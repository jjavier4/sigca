import 'server-only';
import { randomInt } from 'node:crypto';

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

/**
 * Consulta al WS los datos de una referencia ya emitida (monto, vigencia y estado de pago).
 * @returns {Promise<{ referencia: string, costo: number, costoLetras: string,
 *   fechaVencimiento: string, fechaEmision: string, pagada: boolean }>}
 */
export async function consultarReferencia(referencia, usuario) {
  const esEstudiante = Boolean(usuario.numero_control);

  /* Llamada real al WS:
  const response = await fetch(`${process.env.WS_REFERENCIA_URL}/${encodeURIComponent(referencia)}`);
  if (!response.ok) throw new Error(`WS referencia respondió ${response.status}`);
  const data = await response.json();
  return {
    referencia,
    costo: data.costo,
    costoLetras: data.costo_letras,
    fechaVencimiento: data.fecha_vencimiento,
    fechaEmision: data.fecha_emision,
    pagada: data.estado === 'PAGADO',
  };
  */

  return {
    referencia,
    costo: esEstudiante ? 500.0 : 1000.0,
    costoLetras: esEstudiante ? 'QUINIENTOS' : 'MIL',
    fechaVencimiento: '30/12/2024',
    fechaEmision: '01/12/2024',
    pagada: false,
  };
}

/** Arma los datos que espera la plantilla templates/referencia-pago.hbs */
export function datosPdfReferencia(detalle, usuario) {
  const tipoPago = usuario.numero_control
    ? 'Estudiante'
    : 'Investigadores, profesores y público en general';

  const montoFormateado = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(detalle.costo);

  return {
    vigencia: detalle.fechaVencimiento,
    pagoInscripcion: tipoPago,
    referencia: detalle.referencia,
    pago: `${montoFormateado} (${detalle.costoLetras} PESOS 00/100 M.N.)`,
    anio: new Date().getFullYear(),
  };
}
