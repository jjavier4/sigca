import { describe, it, expect } from 'vitest';
import { esPdf } from '@/lib/storage';

describe('esPdf', () => {
  it('reconoce un buffer que empieza con %PDF-', () => {
    expect(esPdf(Buffer.from('%PDF-1.7\n...'))).toBe(true);
  });

  it.each([
    ['ZIP / DOCX', 'PK\u0003\u0004contenido'],
    ['texto plano', 'Hola mundo'],
    ['firma en minúsculas', '%pdf-1.7'],
    ['firma no al inicio', ' %PDF-1.7'],
  ])('rechaza %s', (_descripcion, contenido) => {
    expect(esPdf(Buffer.from(contenido))).toBe(false);
  });

  it('rechaza un buffer vacío', () => {
    expect(esPdf(Buffer.alloc(0))).toBe(false);
  });

  it('rechaza un buffer de menos de 5 bytes', () => {
    expect(esPdf(Buffer.from('%PDF'))).toBe(false);
  });

  it('acepta un buffer de exactamente 5 bytes con la firma', () => {
    expect(esPdf(Buffer.from('%PDF-'))).toBe(true);
  });
});
