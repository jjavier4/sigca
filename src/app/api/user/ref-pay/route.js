import { NextResponse } from 'next/server';
import { authorize } from '@/lib/auth-utils';
import { prisma } from '@/lib/db';
import { contentDisposition } from '@/lib/http';
import { consultarReferencia, datosPdfReferencia } from '@/lib/referenciaPago';
import { generarReferenciaPagoPDF } from '@/lib/pdfGeneratorRef';
export const runtime = 'nodejs'; // puppeteer + fs
export const dynamic = 'force-dynamic';

// Solo genera y sirve el PDF de la referencia ya guardada; la referencia se obtiene con la action generarReferenciaPago
export async function GET(request) {
  const { session, error } = await authorize();
  if (error) return error;

  try {
    const searchParams = new URL(request.url).searchParams;
    const trabajoId = searchParams.get('trabajoId');
    if (!trabajoId) {
      return NextResponse.json({ error: 'Trabajo no encontrado' }, { status: 404 });
    }

    const trabajo = await prisma.trabajos.findFirst({
      where: { id: trabajoId, usuarioId: session.user.id, estado: 'ACEPTADO', convocatoria: { activa: true } },
      select: { id: true },
    });

    // 404 y no 403 para no revelar qué trabajos existen
    if (!trabajo) {
      return NextResponse.json({ error: 'Trabajo no encontrado' }, { status: 404 });
    }

    // Se usa lo guardado en SIGCA; el WS solo se llama al generar
    const referencia = await consultarReferencia(trabajo.id);
    if (!referencia) {
      return NextResponse.json({ error: 'Referencia de pago no generada' }, { status: 404 });
    }
    if (!referencia.vigente) {
      return NextResponse.json({ error: 'La referencia venció; genera una nueva' }, { status: 410 });
    }

    const datosPDF = datosPdfReferencia(referencia);
    const pdfBuffer = await generarReferenciaPagoPDF(datosPDF);

    const download = searchParams.get('download') === '1';

    return new Response(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(pdfBuffer.length),
        'Content-Disposition': contentDisposition(`Referencia_Pago_CIIDICI_${datosPDF.anio}.pdf`, download ? 'attachment' : 'inline'),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=0, must-revalidate', // no cachear en proxies compartidos
        'X-Frame-Options': 'SAMEORIGIN',                        // solo tu sitio puede embeberlo
      },
    });
  } catch (err) {
    console.error('[user/ref-pay]', err);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
