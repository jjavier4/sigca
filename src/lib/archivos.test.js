import { describe, it, expect } from 'vitest';
import { leerPdf, TAMANO_MAXIMO_PDF } from '@/lib/archivos';

const contenidoPdf = '%PDF-1.7\n%contenido de prueba';

/** Crea un File cuyo contenido empieza con `inicio` y mide `tamano` bytes (si se indica). */
function archivo(nombre, inicio = contenidoPdf, tamano) {
  if (tamano === undefined) return new File([inicio], nombre);
  const bytes = new Uint8Array(tamano);
  bytes.set(new TextEncoder().encode(inicio));
  return new File([bytes], nombre);
}

describe('leerPdf', () => {
  it('el tamaño máximo es 10 MB', () => {
    expect(TAMANO_MAXIMO_PDF).toBe(10 * 1024 * 1024);
  });

  it.each([null, undefined, 'archivo.pdf', { name: 'a.pdf', size: 10 }])(
    '%j no es un File → "No se proporcionó ningún archivo"',
    async (valor) => {
      expect(await leerPdf(valor)).toEqual({ error: 'No se proporcionó ningún archivo' });
    }
  );

  it.each(['propuesta.docx', 'propuesta.pdf.exe', 'propuesta'])('%s → "Solo se permiten archivos PDF"', async (nombre) => {
    expect(await leerPdf(archivo(nombre))).toEqual({ error: 'Solo se permiten archivos PDF' });
  });

  it('acepta la extensión .PDF en mayúsculas', async () => {
    expect(await leerPdf(archivo('PROPUESTA.PDF'))).toHaveProperty('buffer');
  });

  it('un archivo de más de 10 MB se rechaza', async () => {
    expect(await leerPdf(archivo('grande.pdf', contenidoPdf, TAMANO_MAXIMO_PDF + 1))).toEqual({
      error: 'El archivo excede el tamaño máximo permitido (10MB)',
    });
  });

  it('un archivo de exactamente 10 MB se acepta', async () => {
    expect(await leerPdf(archivo('limite.pdf', contenidoPdf, TAMANO_MAXIMO_PDF))).toHaveProperty('buffer');
  });

  it('un .pdf cuyo contenido no es PDF → "El archivo no es un PDF válido"', async () => {
    expect(await leerPdf(archivo('falso.pdf', 'PK\u0003\u0004zip'))).toEqual({
      error: 'El archivo no es un PDF válido',
    });
  });

  it('un PDF válido devuelve su contenido como Buffer', async () => {
    const resultado = await leerPdf(archivo('propuesta.pdf'));
    expect(Buffer.isBuffer(resultado.buffer)).toBe(true);
    expect(resultado.buffer.toString('latin1')).toBe(contenidoPdf);
  });
});
