import { describe, it, expect } from 'vitest';
import {
  formatearDiaCalendario,
  formatearFechaHora,
  formatearDiaCorto,
  formatearDiaISO,
  formatearDiaInstitucion,
} from '@/utils/fechas';

// Medianoche UTC del 1 de marzo: en Ciudad de México (UTC-6) todavía es 28 de febrero
const medianocheUtc = '2026-03-01T00:00:00Z';
// 18:30 UTC = 12:30 en Ciudad de México
const tardeUtc = '2026-03-01T18:30:00Z';

describe('formatearDiaCalendario', () => {
  it('usa UTC, así que un día guardado a medianoche no se recorre', () => {
    expect(formatearDiaCalendario(medianocheUtc)).toBe('1 de marzo de 2026');
  });

  it('acepta un objeto Date', () => {
    expect(formatearDiaCalendario(new Date(medianocheUtc))).toBe('1 de marzo de 2026');
  });
});

describe('formatearDiaInstitucion', () => {
  it('usa la hora de Ciudad de México', () => {
    expect(formatearDiaInstitucion(medianocheUtc)).toBe('28 de febrero de 2026');
  });

  it('a mediodía coincide con el día UTC', () => {
    expect(formatearDiaInstitucion(tardeUtc)).toBe('1 de marzo de 2026');
  });
});

describe('formatearFechaHora', () => {
  // Entre la hora y "p.m." ICU puede usar un espacio especial: se compara por partes
  it('incluye fecha y hora en Ciudad de México', () => {
    const texto = formatearFechaHora(tardeUtc);
    expect(texto).toMatch(/^1 de marzo de 2026/);
    expect(texto).toMatch(/12:30/);
    expect(texto).toMatch(/p\.\s?m\./);
  });

  it('a medianoche UTC muestra el día anterior a las 6 p.m.', () => {
    const texto = formatearFechaHora(medianocheUtc);
    expect(texto).toMatch(/^28 de febrero de 2026/);
    expect(texto).toMatch(/06:00/);
  });
});

describe('formatearDiaCorto', () => {
  it('muestra día y mes abreviado', () => {
    expect(formatearDiaCorto(tardeUtc)).toBe('1 mar');
  });

  it('usa la hora de Ciudad de México', () => {
    expect(formatearDiaCorto(medianocheUtc)).toBe('28 feb');
  });
});

describe('formatearDiaISO', () => {
  it('devuelve AAAA-MM-DD en UTC', () => {
    expect(formatearDiaISO(tardeUtc)).toBe('2026-03-01');
  });

  it('a medianoche UTC conserva el día UTC', () => {
    expect(formatearDiaISO(medianocheUtc)).toBe('2026-03-01');
  });

  it('una fecha inválida lanza RangeError', () => {
    expect(() => formatearDiaISO('no es fecha')).toThrow(RangeError);
  });
});
