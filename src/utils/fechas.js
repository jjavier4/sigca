const ZONA_INSTITUCION = 'America/Mexico_City';

export function formatearDiaCalendario(valor) {
  return new Date(valor).toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatearFechaHora(valor) {
  return new Date(valor).toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    // 24 horas: sin am/pm, que Node y los navegadores escriben distinto ("am" vs "a.m.") y rompía la hidratación
    hourCycle: 'h23',
    timeZone: ZONA_INSTITUCION,
  });
}

export function formatearDiaCorto(valor) {
  return new Date(valor).toLocaleDateString('es-MX', {
    month: 'short',
    day: 'numeric',
    timeZone: ZONA_INSTITUCION,
  });
}

export function formatearDiaISO(valor) {
  return new Date(valor).toISOString().slice(0, 10);
}

export function formatearDiaInstitucion(valor) {
  return new Date(valor).toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: ZONA_INSTITUCION,
  });
}
