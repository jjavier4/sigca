// Reglas del RFC compartidas por el servidor (zod) y los formularios del navegador

// Persona física sin homoclave: 4 letras + fecha de nacimiento AAMMDD
export const rfcSinHomoclaveRegex = /^[A-ZÑ&]{4}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/;

// Textos compartidos por los formularios
export const ayudaRfc = 'Primeras 10 posiciones de tu RFC: 4 letras y tu fecha de nacimiento (AAMMDD).';
export const mensajeRfcInvalido =
  'El RFC debe tener 10 caracteres: 4 letras y una fecha de nacimiento válida (AAMMDD). Ejemplo: PAJA850101';

// Homoclave: 3 caracteres alfanuméricos; no se valida el dígito verificador
export const homoclaveRegex = /^[A-Z0-9]{3}$/;

/** Mayúsculas, sin espacios ni guiones. Lo que no es texto se devuelve igual para que zod lo rechace. */
export function normalizarRfc(valor) {
  if (typeof valor !== 'string') return valor;
  return valor.normalize('NFC').toUpperCase().replace(/[\s-]/g, '');
}

/** AAMMDD debe existir en 19AA o en 20AA (el siglo es ambiguo, p. ej. el 29 de febrero) */
export function esFechaRfcValida(rfc) {
  const [anio, mes, dia] = [rfc.slice(4, 6), rfc.slice(6, 8), rfc.slice(8, 10)].map(Number);
  return [1900, 2000].some((siglo) => {
    const fecha = new Date(Date.UTC(siglo + anio, mes - 1, dia));
    return fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
  });
}

export function esRfcSinHomoclaveValido(valor) {
  const rfc = normalizarRfc(valor);
  return typeof rfc === 'string' && rfcSinHomoclaveRegex.test(rfc) && esFechaRfcValida(rfc);
}

export function esHomoclaveValida(valor) {
  const homoclave = normalizarRfc(valor);
  return typeof homoclave === 'string' && homoclaveRegex.test(homoclave);
}
