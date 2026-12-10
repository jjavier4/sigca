'use server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { autorizarAccion, validarDatos, resultadoOk, resultadoError } from '@/lib/actions';
import { getDatosFiscalesParaTrabajo } from '@/lib/data/usuarios';
import { referenciaPagoSchema } from '@/lib/validation';
import {
  solicitarReferencia,
  consultarReferencia,
  ErrorServicioReferencias,
  mensajeServicioNoDisponible,
} from '@/lib/referenciaPago';

export async function obtenerDatosFiscales(trabajoId) {
  // El usuario sale siempre de la sesión; el cliente solo indica el trabajo
  const { session, error: errorAutorizacion } = await autorizarAccion();
  if (errorAutorizacion) return errorAutorizacion;

  if (typeof trabajoId !== 'string' || !trabajoId) return resultadoError('Falta el trabajo');

  const datos = await getDatosFiscalesParaTrabajo(session.user.id, trabajoId);
  if (!datos) return resultadoError('Trabajo no encontrado');

  return resultadoOk('Datos fiscales obtenidos', { datos });
}

// Firma compatible con useActionState: (estadoPrevio, formData)
export async function generarReferenciaPago(_estadoPrevio, formData) {
  const { session, error: errorAutorizacion } = await autorizarAccion();
  if (errorAutorizacion) return errorAutorizacion;

  if (!(formData instanceof FormData)) return resultadoError('Faltan datos');

  const { data, error: errorDatos } = validarDatos(referenciaPagoSchema, {
    trabajoId: formData.get('trabajoId'),
    tipoUsuario: formData.get('tipoUsuario'),
    numeroControl: formData.get('numeroControl'),
    numeroProfesor: formData.get('numeroProfesor'),
    requiereFactura: formData.get('requiereFactura') === 'on',
    homoclave: formData.get('homoclave'),
  });
  if (errorDatos) return errorDatos;

  const userId = session.user.id;
  // La factura solo aplica a externos
  const requiereFactura = data.tipoUsuario === 'externo' && data.requiereFactura;

  const trabajo = await prisma.trabajos.findFirst({
    where: { id: data.trabajoId, usuarioId: userId, estado: 'ACEPTADO', convocatoria: { activa: true } },
    select: {
      id: true,
      referencia_pago: true,
      usuario: {
        select: { rfc: true, homoclave: true, numero_control: true, numero_profesor: true },
      },
    },
  });
  if (!trabajo) return resultadoError('Trabajo no encontrado');

  const usuario = trabajo.usuario;

  try {
    // Solo se guardan los datos que falten; los ya registrados se corrigen desde el perfil
    const faltantes = {};

    if (data.tipoUsuario === 'alumno' && !usuario.numero_control) {
      if (!data.numeroControl) return resultadoError('Debes proporcionar tu número de control');
      faltantes.numero_control = data.numeroControl;
    }
    if (data.tipoUsuario === 'profesor' && !usuario.numero_profesor) {
      if (!data.numeroProfesor) return resultadoError('Debes proporcionar tu número de profesor');
      faltantes.numero_profesor = data.numeroProfesor;
    }
    if (requiereFactura && !usuario.homoclave) {
      if (!data.homoclave) return resultadoError('Debes proporcionar tu homoclave para la factura');
      faltantes.homoclave = data.homoclave;
    }

    if (Object.keys(faltantes).length > 0) {
      await prisma.usuarios.update({ where: { id: userId }, data: faltantes });
      Object.assign(usuario, faltantes);
    }

    // Se permite generar cuantas referencias haga falta, salvo que la anterior ya esté pagada
    if (trabajo.referencia_pago) {
      const anterior = await consultarReferencia(trabajo.referencia_pago, usuario);
      if (anterior.pagada) return resultadoError('Este trabajo ya está pagado');
    }

    const respuesta = await solicitarReferencia(usuario, {
      requiereFactura,
      tipoUsuario: data.tipoUsuario,
    });
    // La validación completa de la respuesta llega en la fase de procesamiento
    if (!respuesta.referencia) throw new ErrorServicioReferencias('sin-referencia');

    await prisma.trabajos.update({
      where: { id: trabajo.id },
      data: { referencia_pago: String(respuesta.referencia) },
    });
  } catch (error) {
    if (error instanceof ErrorServicioReferencias) {
      console.error('[generarReferenciaPago]', error.causa, error.detalle ?? '');
      return resultadoError(mensajeServicioNoDisponible);
    }
    if (error.code === 'P2002') {
      const target = error.meta?.target;
      const duplicado = (campo) => target?.includes?.(campo);
      if (duplicado('numero_control')) return resultadoError('El número de control ya está registrado');
      if (duplicado('numero_profesor')) return resultadoError('El número de profesor ya está registrado');
      return resultadoError('La referencia ya está asignada a otro trabajo');
    }
    console.error('[generarReferenciaPago]', error);
    return resultadoError('No se pudo generar la referencia de pago');
  }

  revalidatePath('/author');
  return resultadoOk('Referencia de pago generada', { trabajoId: trabajo.id });
}
