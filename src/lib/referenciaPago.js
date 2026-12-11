import 'server-only';
import { randomInt } from 'node:crypto';
import { prisma } from '@/lib/db';
import { respuestaWsReferenciaSchema } from '@/lib/validation';

// Integración con el web service de referencias de pago (DEPIWSCidici).
// URL en WS_REFERENCIA_URL, p. ej. https://192.168.40.112:8181/DEPIWSCidici/rest/ReferenceCidici
// Si el WS usa un certificado propio, Node debe confiar en él con NODE_EXTRA_CA_CERTS=/ruta/al/certificado.pem

// El WS recibe solo la inicial del tipo de usuario
const inicialTipoUsuario = { externo: 'E', alumno: 'A', profesor: 'P' };

const tiempoEsperaWs = 15000;
const diasVigenciaSimulada = 14;
const zonaInstitucion = 'America/Mexico_City';

/** Fallo al hablar con el WS; la causa es para el log, el usuario ve un mensaje genérico. */
export class ErrorServicioReferencias extends Error {
  constructor(causa, detalle) {
    super(`WS de referencias: ${causa}`);
    this.name = 'ErrorServicioReferencias';
    this.causa = causa;
    this.detalle = detalle;
  }
}

export const mensajeServicioNoDisponible =
  'El servicio de referencias de pago no está disponible. Intenta más tarde.';

// Códigos de Node que indican que no se confía en el certificado del WS
const codigosCertificado = new Set([
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'CERT_HAS_EXPIRED',
]);

/** Traduce el error de fetch a una causa legible para el log (sin datos personales). */
function causaDeErrorDeRed(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return { causa: 'tiempo-agotado' };
  const codigo = error?.cause?.code ?? error?.code;
  if (codigosCertificado.has(codigo)) return { causa: 'certificado-no-confiable', detalle: codigo };
  return { causa: 'sin-conexion', detalle: codigo ?? error?.message };
}

function formatearDiaWs(fecha) {
  return fecha.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: zonaInstitucion,
  });
}

// Respuesta con la misma forma que el WS real, para desarrollo sin acceso a su red
function respuestaSimulada(tipoUsuario) {
  const hoy = new Date();
  const vencimiento = new Date(hoy.getTime() + diasVigenciaSimulada * 24 * 60 * 60 * 1000);
  const referencia = Array.from({ length: 41 }, () => randomInt(10)).join('');
  const concepto = { A: 'CIDICI ALUMNOS', P: 'CIDICI PROFESORES', E: 'CIDICI EXTERNOS' }[tipoUsuario];

  return {
    concepto,
    emision: formatearDiaWs(hoy),
    monto: 1000,
    montoLetra: 'UN MIL PESOS 00/100 M.N.',
    nombre: 'USUARIO DE PRUEBA',
    referencia,
    vencimiento: formatearDiaWs(vencimiento),
  };
}

// El WS ya tiene los datos financieros de alumnos y profesores; a los externos los identifica por RFC
function idUsuarioExterno(usuario, requiereFactura) {
  if (!requiereFactura) return usuario.rfc;
  return usuario.homoclave ? `${usuario.rfc}${usuario.homoclave}` : null;
}

/**
 * Parámetros que espera el WS:
 * - idUsuario: alumno → numero_control, profesor → numero_profesor,
 *   externo → RFC completo (13) si requiere factura; si no, RFC sin homoclave (10)
 * - tipoUsuario: E, A o P
 */
export function parametrosReferencia(usuario, { requiereFactura, tipoUsuario }) {
  const idUsuario = {
    externo: idUsuarioExterno(usuario, requiereFactura),
    alumno: usuario.numero_control,
    profesor: usuario.numero_profesor,
  }[tipoUsuario];

  return {
    idUsuario,
    tipoUsuario: inicialTipoUsuario[tipoUsuario],
  };
}

/**
 * Solicita al WS una referencia nueva y devuelve su JSON tal cual:
 * { concepto, emision, monto, montoLetra, nombre, referencia, vencimiento }.
 * La validación de esos campos y su almacenamiento se hacen fuera de esta función.
 * @throws {ErrorServicioReferencias} si el WS no responde, no es confiable o no devuelve JSON
 */
export async function solicitarReferencia(usuario, opciones) {
  const parametros = parametrosReferencia(usuario, opciones);
  if (!parametros.idUsuario || !parametros.tipoUsuario) {
    throw new Error('Faltan datos para solicitar la referencia');
  }

  const urlBase = process.env.WS_REFERENCIA_URL;
  if (!urlBase) {
    if (process.env.NODE_ENV === 'production') throw new ErrorServicioReferencias('sin-configurar');
    // Sin idUsuario en el log: es un dato personal (RFC o número de control)
    console.warn('[referenciaPago] WS_REFERENCIA_URL no definida, se usa una respuesta simulada', {
      tipoUsuario: parametros.tipoUsuario,
    });
    return respuestaSimulada(parametros.tipoUsuario);
  }

  const url = new URL(urlBase);
  url.search = new URLSearchParams(parametros).toString();

  let response;
  try {
    response = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(tiempoEsperaWs),
    });
  } catch (error) {
    const { causa, detalle } = causaDeErrorDeRed(error);
    throw new ErrorServicioReferencias(causa, detalle);
  }

  if (!response.ok) throw new ErrorServicioReferencias('respuesta-http', response.status);

  const texto = await response.text();
  try {
    const data = JSON.parse(texto);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('no es un objeto');
    return data;
  } catch {
    throw new ErrorServicioReferencias('respuesta-no-json', response.headers.get('content-type'));
  }
}

// ── Referencias guardadas en SIGCA ──────────────────────────────────────────

/** Valida el JSON del WS; si no cumple, se trata como falla del servicio y no se guarda nada. */
export function validarRespuestaWs(respuesta) {
  const resultado = respuestaWsReferenciaSchema.safeParse(respuesta);
  if (!resultado.success) {
    const campos = resultado.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new ErrorServicioReferencias('respuesta-invalida', campos);
  }
  return resultado.data;
}

// Día de hoy (AAAA-MM-DD) en la zona de la institución
function hoyInstitucion() {
  return new Date().toLocaleDateString('en-CA', { timeZone: zonaInstitucion });
}

// Las columnas DATE llegan como Date a medianoche UTC
const diaIso = (fecha) => fecha.toISOString().slice(0, 10);
const diaWs = (fecha) => diaIso(fecha).split('-').reverse().join('/');

/** Vigente durante todo el día de vencimiento, en hora de la Ciudad de México. */
export function esReferenciaVigente(registro) {
  return diaIso(registro.vencimiento) >= hoyInstitucion();
}

/** Resumen serializable para las cards: { vigente, vencimiento: 'dd/mm/aaaa' } */
export function resumenReferencia(registro) {
  if (!registro) return null;
  return { vigente: esReferenciaVigente(registro), vencimiento: diaWs(registro.vencimiento) };
}

/**
 * Referencia guardada de un trabajo, con su vigencia. No llama al WS.
 * @returns {Promise<null | (import('@prisma/client').Referencias & { vigente: boolean })>}
 */
export async function consultarReferencia(trabajoId) {
  const registro = await prisma.referencias.findUnique({ where: { trabajoId } });
  return registro && { ...registro, vigente: esReferenciaVigente(registro) };
}

/** Guarda la respuesta del WS; si había una referencia vencida, la reemplaza en la misma transacción. */
export async function guardarReferencia(trabajoId, datos) {
  return prisma.$transaction(async (tx) => {
    await tx.referencias.deleteMany({ where: { trabajoId } });
    return tx.referencias.create({ data: { trabajoId, ...datos } });
  });
}

const formatoMoneda = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Arma los datos que espera la plantilla templates/referencia-pago.hbs con lo que devolvió el WS */
export function datosPdfReferencia(registro) {
  return {
    vigencia: diaWs(registro.vencimiento),
    pagoInscripcion: registro.concepto,
    referencia: registro.referencia,
    pago: `${formatoMoneda.format(Number(registro.monto))} (${registro.montoLetra})`,
    nombre: registro.nombre,
    anio: registro.emision.getUTCFullYear(),
  };
}
