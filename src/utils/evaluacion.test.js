import { describe, it, expect } from 'vitest';
import { superaUmbral, umbralIaPlagio, maxAsignacionesRevisor } from '@/utils/evaluacion';

describe('superaUmbral', () => {
  it.each([
    [29.99, false],
    [30, true],
    [30.01, true],
    [0, false],
    [100, true],
  ])('%s → %s', (valor, esperado) => {
    expect(superaUmbral(valor)).toBe(esperado);
  });

  it.each([null, undefined])('%s no supera el umbral', (valor) => {
    expect(superaUmbral(valor)).toBe(false);
  });
});

describe('constantes de evaluación', () => {
  it('el umbral de IA y plagio es 30', () => {
    expect(umbralIaPlagio).toBe(30);
  });

  it('un revisor puede tener hasta 4 asignaciones', () => {
    expect(maxAsignacionesRevisor).toBe(4);
  });
});
