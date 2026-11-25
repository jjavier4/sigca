import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { headers } from 'next/headers';
import {
  consumir,
  excedido,
  reiniciar,
  ipDe,
  limitarPeticion,
  limitarAccion,
  QUINCE_MINUTOS,
  UNA_HORA,
} from '@/lib/rate-limit';

// headers() solo existe dentro de una petición de Next
vi.mock('next/headers', () => ({ headers: vi.fn() }));

const unMinuto = 60 * 1000;
const store = globalThis.__rateLimitStore;

beforeEach(() => {
  store.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('constantes', () => {
  it('QUINCE_MINUTOS y UNA_HORA están en milisegundos', () => {
    expect(QUINCE_MINUTOS).toBe(15 * 60 * 1000);
    expect(UNA_HORA).toBe(60 * 60 * 1000);
  });
});

describe('consumir', () => {
  it('permite intentos hasta el límite y bloquea el siguiente', () => {
    expect(consumir('login', 2, unMinuto).permitido).toBe(true);
    expect(consumir('login', 2, unMinuto).permitido).toBe(true);
    expect(consumir('login', 2, unMinuto).permitido).toBe(false);
  });

  it('reintentarEn indica los segundos que faltan para reiniciar la ventana', () => {
    expect(consumir('login', 2, unMinuto).reintentarEn).toBe(60);
    vi.advanceTimersByTime(15 * 1000);
    expect(consumir('login', 2, unMinuto).reintentarEn).toBe(45);
  });

  it('reinicia el contador cuando termina la ventana', () => {
    consumir('login', 1, unMinuto);
    expect(consumir('login', 1, unMinuto).permitido).toBe(false);

    vi.advanceTimersByTime(unMinuto);
    expect(consumir('login', 1, unMinuto).permitido).toBe(true);
  });

  it('cada clave lleva su propio contador', () => {
    consumir('a', 1, unMinuto);
    expect(consumir('b', 1, unMinuto).permitido).toBe(true);
  });

  it('al llegar a 10000 claves purga primero las vencidas', () => {
    for (let i = 0; i < 10000; i++) consumir(`vieja-${i}`, 5, unMinuto);
    vi.advanceTimersByTime(unMinuto);

    consumir('nueva', 5, unMinuto);
    expect(store.size).toBe(1);
    expect(store.has('nueva')).toBe(true);
  });

  it('si todas siguen vigentes descarta las más antiguas para no pasar de 10000', () => {
    for (let i = 0; i < 10000; i++) consumir(`vigente-${i}`, 5, unMinuto);

    consumir('nueva', 5, unMinuto);
    expect(store.size).toBe(10000);
    expect(store.has('vigente-0')).toBe(false);
    expect(store.has('nueva')).toBe(true);
  });
});

describe('excedido', () => {
  it('es false si la clave no existe', () => {
    expect(excedido('login', 3)).toBe(false);
  });

  it('es false por debajo del límite y true al alcanzarlo', () => {
    consumir('login', 2, unMinuto);
    expect(excedido('login', 2)).toBe(false);
    consumir('login', 2, unMinuto);
    expect(excedido('login', 2)).toBe(true);
  });

  it('no cuenta un intento nuevo', () => {
    consumir('login', 2, unMinuto);
    excedido('login', 2);
    excedido('login', 2);
    expect(store.get('login').count).toBe(1);
  });

  it('es false cuando la ventana ya venció', () => {
    consumir('login', 1, unMinuto);
    vi.advanceTimersByTime(unMinuto);
    expect(excedido('login', 1)).toBe(false);
  });
});

describe('reiniciar', () => {
  it('borra el contador de la clave', () => {
    consumir('login', 1, unMinuto);
    reiniciar('login');
    expect(store.has('login')).toBe(false);
    expect(consumir('login', 1, unMinuto).permitido).toBe(true);
  });
});

describe('ipDe', () => {
  it('toma la primera IP de x-forwarded-for', () => {
    expect(ipDe(new Headers({ 'x-forwarded-for': ' 10.0.0.1 , 10.0.0.2' }))).toBe('10.0.0.1');
  });

  it('usa x-real-ip si no hay x-forwarded-for', () => {
    expect(ipDe(new Headers({ 'x-real-ip': '10.0.0.9' }))).toBe('10.0.0.9');
  });

  it('sin cabeceras devuelve "desconocida"', () => {
    expect(ipDe(new Headers())).toBe('desconocida');
  });

  it('acepta un objeto plano', () => {
    expect(ipDe({ 'x-forwarded-for': '10.0.0.3' })).toBe('10.0.0.3');
  });

  it.each([undefined, null])('con %s devuelve "desconocida"', (valor) => {
    expect(ipDe(valor)).toBe('desconocida');
  });
});

describe('limitarPeticion', () => {
  const peticion = (ip = '10.0.0.1') => ({ headers: new Headers({ 'x-forwarded-for': ip }) });

  it('devuelve null dentro del límite', () => {
    expect(limitarPeticion(peticion(), 'login', { porIp: { limite: 2, ventanaMs: unMinuto } })).toBeNull();
  });

  it('al superar el límite por IP devuelve 429 con Retry-After', async () => {
    const opciones = { porIp: { limite: 1, ventanaMs: unMinuto } };
    limitarPeticion(peticion(), 'login', opciones);
    const respuesta = limitarPeticion(peticion(), 'login', opciones);

    expect(respuesta.status).toBe(429);
    expect(respuesta.headers.get('Retry-After')).toBe('60');
    expect(await respuesta.json()).toEqual({ error: 'Demasiados intentos. Intenta de nuevo más tarde.' });
  });

  it('IPs distintas no comparten límite', () => {
    const opciones = { porIp: { limite: 1, ventanaMs: unMinuto } };
    limitarPeticion(peticion('10.0.0.1'), 'login', opciones);
    expect(limitarPeticion(peticion('10.0.0.2'), 'login', opciones)).toBeNull();
  });

  it('cuenta por clave aunque cambie la IP', () => {
    const opciones = { porClave: { limite: 1, ventanaMs: unMinuto }, clave: 'ana@b.mx' };
    limitarPeticion(peticion('10.0.0.1'), 'login', opciones);
    expect(limitarPeticion(peticion('10.0.0.2'), 'login', opciones)?.status).toBe(429);
  });

  it('porClave sin clave no limita', () => {
    const opciones = { porClave: { limite: 1, ventanaMs: unMinuto } };
    limitarPeticion(peticion(), 'login', opciones);
    expect(limitarPeticion(peticion(), 'login', opciones)).toBeNull();
  });

  it('Retry-After usa la espera más larga entre IP y clave', () => {
    const opciones = {
      porIp: { limite: 1, ventanaMs: unMinuto },
      porClave: { limite: 1, ventanaMs: QUINCE_MINUTOS },
      clave: 'ana@b.mx',
    };
    limitarPeticion(peticion(), 'login', opciones);
    expect(limitarPeticion(peticion(), 'login', opciones).headers.get('Retry-After')).toBe('900');
  });

  it('sin límites configurados devuelve null', () => {
    expect(limitarPeticion(peticion(), 'login')).toBeNull();
  });
});

describe('limitarAccion', () => {
  beforeEach(() => {
    vi.mocked(headers).mockResolvedValue(new Headers({ 'x-forwarded-for': '10.0.0.1' }));
  });

  it('devuelve false dentro del límite y true al superarlo', async () => {
    const opciones = { porIp: { limite: 1, ventanaMs: unMinuto } };
    expect(await limitarAccion('registro', opciones)).toBe(false);
    expect(await limitarAccion('registro', opciones)).toBe(true);
  });

  it('usa la IP de las cabeceras de la petición', async () => {
    await limitarAccion('registro', { porIp: { limite: 5, ventanaMs: unMinuto } });
    expect(store.has('registro:ip:10.0.0.1')).toBe(true);
  });
});
