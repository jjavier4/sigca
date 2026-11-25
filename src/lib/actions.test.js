import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';
import { getSession } from '@/lib/auth-utils';
import { resultadoOk, resultadoError, validarDatos, autorizarAccion } from '@/lib/actions';

// auth-utils depende de next-auth y de la configuración de Prisma: solo interesa la sesión
vi.mock('@/lib/auth-utils', () => ({ getSession: vi.fn() }));

describe('resultadoOk', () => {
  it('devuelve ok: true con el mensaje', () => {
    expect(resultadoOk('Guardado')).toEqual({ ok: true, message: 'Guardado' });
  });

  it('agrega los datos extra', () => {
    expect(resultadoOk('Creado', { id: 'x-1' })).toEqual({ ok: true, message: 'Creado', id: 'x-1' });
  });
});

describe('resultadoError', () => {
  it('devuelve ok: false con el error', () => {
    expect(resultadoError('Falló')).toEqual({ ok: false, error: 'Falló' });
  });
});

describe('validarDatos', () => {
  const schema = z.object({
    nombre: z.string().trim().min(1, 'Falta el nombre'),
    edad: z.number({ error: 'La edad debe ser un número' }),
  });

  it('con datos válidos devuelve data ya transformada', () => {
    expect(validarDatos(schema, { nombre: '  Ana ', edad: 30 })).toEqual({ data: { nombre: 'Ana', edad: 30 } });
  });

  it('con datos inválidos devuelve el primer mensaje como resultadoError', () => {
    expect(validarDatos(schema, { nombre: '', edad: 'treinta' })).toEqual({
      error: { ok: false, error: 'Falta el nombre' },
    });
  });

  it('no devuelve data cuando hay error', () => {
    expect(validarDatos(schema, {})).not.toHaveProperty('data');
  });
});

describe('autorizarAccion', () => {
  const sesion = (rol) => ({ user: { id: 'u-1', rol } });

  beforeEach(() => {
    vi.mocked(getSession).mockReset();
  });

  it('sin sesión → "No autenticado"', async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect(await autorizarAccion(['COMITE'])).toEqual({ error: { ok: false, error: 'No autenticado' } });
  });

  it('sesión sin id de usuario → "No autenticado"', async () => {
    vi.mocked(getSession).mockResolvedValue({ user: { rol: 'COMITE' } });
    expect(await autorizarAccion(['COMITE'])).toEqual({ error: { ok: false, error: 'No autenticado' } });
  });

  it('rol no incluido → "No autorizado"', async () => {
    vi.mocked(getSession).mockResolvedValue(sesion('AUTOR'));
    expect(await autorizarAccion(['COMITE', 'ADMIN'])).toEqual({ error: { ok: false, error: 'No autorizado' } });
  });

  it('rol incluido → devuelve la sesión', async () => {
    const actual = sesion('ADMIN');
    vi.mocked(getSession).mockResolvedValue(actual);
    expect(await autorizarAccion(['COMITE', 'ADMIN'])).toEqual({ session: actual });
  });

  it('sin lista de roles, cualquier usuario autenticado pasa', async () => {
    const actual = sesion('AUTOR');
    vi.mocked(getSession).mockResolvedValue(actual);
    expect(await autorizarAccion()).toEqual({ session: actual });
  });
});
