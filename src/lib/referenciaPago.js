import 'server-only';

// Integración con el web service de referencias de pago.
// Mientras no exista el WS real, ambas funciones devuelven datos simulados (los mismos de antes).

function datosSolicitante(usuario, requiereFactura) {
  return {
    nombre: `${usuario.nombre} ${usuario.apellidoP} ${usuario.apellidoM}`,
    numeroControl: usuario.numero_control ?? 'N/A',
    // Con factura se identifica por RFC; si no, se mantiene la regla anterior (CURP y si no hay, RFC)
    identificador: requiereFactura ? usuario.rfc : (usuario.curp ?? usuario.rfc),
  };
}

/**
 * Solicita al WS una referencia nueva. Se llama cada vez que el usuario la genera
 * (pudo extraviar el archivo o vencerse la fecha).
 * @returns {Promise<{ referencia: string }>}
 */
export async function solicitarReferencia(usuario, { requiereFactura = false } = {}) {
  const solicitante = datosSolicitante(usuario, requiereFactura);

  /* Llamada real al WS:
  const response = await fetch(process.env.WS_REFERENCIA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: solicitante.nombre,
      numero_control: solicitante.numeroControl,
      id: solicitante.identificador,
      factura: requiereFactura,
    }),
  });
  if (!response.ok) throw new Error(`WS referencia respondió ${response.status}`);
  const { referencia } = await response.json();
  return { referencia };
  */

  void solicitante;
  return { referencia: '123456789012345677' };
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
