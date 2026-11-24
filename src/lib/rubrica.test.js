import { describe, it, expect } from 'vitest';
import { calcularPorcentaje, PUNTAJES_RUBRICA, PUNTAJE_MAXIMO_POR_CRITERIO } from '@/lib/rubrica';

describe('calcularPorcentaje', () => {
  it('todos los criterios en 10 da 100', () => {
    expect(calcularPorcentaje(3, [10, 10, 10])).toBe(100);
  });

  it('todos los criterios en 0 da 0', () => {
    expect(calcularPorcentaje(3, [0, 0, 0])).toBe(0);
  });

  it('una mezcla de puntajes da el porcentaje proporcional', () => {
    expect(calcularPorcentaje(3, [10, 8, 6])).toBe(80);
  });

  it('sin criterios devuelve 0 en lugar de dividir entre cero', () => {
    expect(calcularPorcentaje(0, [])).toBe(0);
  });

  it('los criterios sin valor cuentan como 0', () => {
    expect(calcularPorcentaje(3, [10, 10])).toBeCloseTo(66.67, 2);
  });

  it('devuelve el valor sin redondear cuando el resultado es periódico', () => {
    expect(calcularPorcentaje(3, [8, 8, 6])).toBeCloseTo(73.33, 2);
  });
});

describe('constantes de la rúbrica', () => {
  it('los puntajes permitidos son 10, 8, 6 y 0', () => {
    expect(PUNTAJES_RUBRICA).toEqual([10, 8, 6, 0]);
  });

  it('el puntaje máximo por criterio es 10', () => {
    expect(PUNTAJE_MAXIMO_POR_CRITERIO).toBe(10);
  });
});
