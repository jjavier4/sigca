import 'server-only';
import { prisma } from '@/lib/db';
import { resumenReferencia } from '@/lib/referenciaPago';

export async function getTrabajosDeAutor(usuarioId) {
  const trabajos = await prisma.trabajos.findMany({
    where: {
      usuarioId,
      convocatoria: { activa: true },
    },
    select: {
      id: true,
      titulo: true,
      tipo: true,
      estado: true,
      createdAt: true,
      updatedAt: true,
      referencia: { select: { vencimiento: true } },
      convocatoria: { select: { id: true, titulo: true, descripcion: true } },
      coautores: { select: { id: true, nombre: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Al cliente solo llega { vigente, vencimiento }, nunca el número de referencia
  return trabajos.map((trabajo) => ({
    ...trabajo,
    referencia: trabajo.estado === 'ACEPTADO' ? resumenReferencia(trabajo.referencia) : null,
  }));
}
