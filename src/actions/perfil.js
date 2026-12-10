'use server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { autorizarAccion, validarDatos, resultadoOk, resultadoError } from '@/lib/actions';
import { actualizarPerfilSchema } from '@/lib/validation';

export async function actualizarPerfil(datos) {
  const { session, error: errorAutorizacion } = await autorizarAccion(['AUTOR']);
  if (errorAutorizacion) return errorAutorizacion;

  const { data, error: errorDatos } = validarDatos(actualizarPerfilSchema, datos);
  if (errorDatos) return errorDatos;

  // undefined = campo vacío o no enviado; Prisma lo deja sin cambios (se conserva el último dato)
  const cambios = {
    numero_control: data.numeroControl,
    numero_profesor: data.numeroProfesor,
    homoclave: data.homoclave,
  };

  try {
    const { count } = await prisma.usuarios.updateMany({
      where: { id: session.user.id },
      data: cambios,
    });

    if (count === 0) return resultadoError('Usuario no encontrado');
  } catch (error) {
    if (error.code === 'P2002') {
      const target = [].concat(error.meta?.target ?? []).join(',');
      if (target.includes('numero_profesor')) return resultadoError('El número de profesor ya está registrado');
      return resultadoError('El número de control ya está registrado');
    }
    throw error;
  }

  revalidatePath('/author/settings');
  return resultadoOk('Perfil actualizado exitosamente');
}
