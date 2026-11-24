import { describe, it, expect, afterEach, vi } from 'vitest';
import { calcularPromedio, asignacionesPendientes, anioActualPrefijo } from '@/lib/evaluacion';

const conCalificaciones = (...calificaciones) =>
  calificaciones.map((calificacion) => ({ calificacion }));

describe('calcularPromedio', () => {
  it('sin asignaciones devuelve null', () => {
    expect(calcularPromedio([])).toBeNull();
  });

  it('con una sola asignación devuelve su calificación', () => {
    expect(calcularPromedio(conCalificaciones(92.5))).toBe(92.5);
  });

  it('promedia varias calificaciones', () => {
    expect(calcularPromedio(conCalificaciones(85, 90, 77))).toBe(84);
  });

  it('redondea a 2 decimales', () => {
    expect(calcularPromedio(conCalificaciones(80, 85, 86))).toBe(83.67);
  });

  it('ignora las calificaciones null', () => {
    expect(calcularPromedio(conCalificaciones(70, null))).toBe(70);
  });

  it('si todas las calificaciones son null devuelve null', () => {
    expect(calcularPromedio(conCalificaciones(null, null))).toBeNull();
  });

  // toFixed trabaja sobre el valor binario: 80.005 se guarda como 80.00499… y redondea hacia abajo
  it('documenta el redondeo de toFixed en valores que terminan en 5', () => {
    expect(calcularPromedio(conCalificaciones(80.01, 80))).toBe(80);
  });
});

describe('asignacionesPendientes', () => {
  it('una asignación activa está pendiente', () => {
    const activa = { activa: true, calificacion: null };
    expect(asignacionesPendientes([activa])).toEqual([activa]);
  });

  it('una asignación inactiva sin calificación está pendiente', () => {
    const sinCalificar = { activa: false, calificacion: null };
    expect(asignacionesPendientes([sinCalificar])).toEqual([sinCalificar]);
  });

  it('una asignación inactiva y calificada no está pendiente', () => {
    expect(asignacionesPendientes([{ activa: false, calificacion: 90 }])).toEqual([]);
  });

  it('separa las pendientes de las terminadas', () => {
    const terminada = { activa: false, calificacion: 90 };
    const activa = { activa: true, calificacion: null };
    expect(asignacionesPendientes([terminada, activa])).toEqual([activa]);
  });

  it('sin asignaciones devuelve un arreglo vacío', () => {
    expect(asignacionesPendientes([])).toEqual([]);
  });
});

describe('anioActualPrefijo', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('devuelve el año actual seguido de un guion', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-10T12:00:00Z'));
    expect(anioActualPrefijo()).toBe('2026-');
  });
});
