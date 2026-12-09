import 'server-only';
import { prisma } from '@/lib/db';

export async function getPerfil(userId) {
  return prisma.usuarios.findUnique({
    where: { id: userId },
    select: { rfc: true, homoclave: true, numero_control: true, numero_profesor: true },
  });
}

export async function getUsuariosPorRoles(roles) {
  return prisma.usuarios.findMany({
    where: { rol: { in: roles } },
    select: {
      id: true,
      nombre: true,
      email: true,
      rol: true,
      bloqueada: true,
    },
    orderBy: [{ rol: 'asc' }, { createdAt: 'desc' }],
  });
}

export async function contarUsuariosPorRol() {
  const grupos = await prisma.usuarios.groupBy({
    by: ['rol'],
    _count: { _all: true },
  });

  const conteos = Object.fromEntries(grupos.map((grupo) => [grupo.rol, grupo._count._all]));
  const total = grupos.reduce((suma, grupo) => suma + grupo._count._all, 0);

  return { ...conteos, total };
}

// Datos fiscales del dueño de un trabajo aceptado; null si el trabajo no es suyo o no está aceptado
export async function getDatosFiscalesParaTrabajo(userId, trabajoId) {
  const trabajo = await prisma.trabajos.findFirst({
    where: { id: trabajoId, usuarioId: userId, estado: 'ACEPTADO', convocatoria: { activa: true } },
    select: {
      referencia_pago: true,
      usuario: { select: { rfc: true, homoclave: true, numero_control: true, numero_profesor: true } },
    },
  });

  if (!trabajo) return null;

  return {
    rfc: trabajo.usuario.rfc,
    homoclave: trabajo.usuario.homoclave,
    numeroControl: trabajo.usuario.numero_control,
    numeroProfesor: trabajo.usuario.numero_profesor,
    referenciaGenerada: Boolean(trabajo.referencia_pago),
  };
}
