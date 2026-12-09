import 'server-only';

// Integración con el web service de referencias de pago (DEPICidiciWS).
// URL base en WS_REFERENCIA_URL, p. ej. https://192.168.40.124:8181/DEPICidiciWS/rest/ReferenceCidici

// El WS recibe solo la inicial del tipo de usuario
const inicialTipoUsuario = { externo: 'E', alumno: 'A', profesor: 'P' };

const tiempoEsperaWs = 15000;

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
 * Solicita al WS una referencia nueva. Se llama cada vez que el usuario la genera
 * (pudo extraviar el archivo o vencerse la fecha).
 * @returns {Promise<{ referencia: string }>}
 */
export async function solicitarReferencia(usuario, opciones) {
  const parametros = parametrosReferencia(usuario, opciones);
  if (!parametros.idUsuario || !parametros.tipoUsuario) {
    throw new Error('Faltan datos para solicitar la referencia');
  }

  const urlBase = process.env.WS_REFERENCIA_URL;
  if (!urlBase) {
    if (process.env.NODE_ENV === 'production') throw new Error('Falta WS_REFERENCIA_URL');
    // En desarrollo, sin acceso a la red del WS, se mantiene la referencia simulada
    // Sin idUsuario en el log: es un dato personal (RFC o número de control)
    console.warn('[referenciaPago] WS_REFERENCIA_URL no definida, se usa una referencia simulada', {
      tipoUsuario: parametros.tipoUsuario,
    });
    return { referencia: '123456789012345677' };
  }

  const url = new URL(urlBase);
  url.search = new URLSearchParams(parametros).toString();

  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(tiempoEsperaWs),
  });
  if (!response.ok) throw new Error(`WS referencia respondió ${response.status}`);

  // TODO: confirmar el formato de la respuesta del WS; se asume JSON con el campo "referencia"
  const data = await response.json();
  if (!data?.referencia) throw new Error('El WS no devolvió una referencia');
  return { referencia: String(data.referencia) };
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
