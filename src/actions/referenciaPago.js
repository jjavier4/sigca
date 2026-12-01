'use server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { autorizarAccion, validarDatos, resultadoOk, resultadoError } from '@/lib/actions';
import { getDatosFiscalesParaTrabajo } from '@/lib/data/usuarios';
import { referenciaPagoSchema } from '@/lib/validation';
import { solicitarReferencia, consultarReferencia } from '@/lib/referenciaPago';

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
    requiereFactura: formData.get('requiereFactura') === 'on',
    rfc: formData.get('rfc'),
  });
  if (errorDatos) return errorDatos;

  const userId = session.user.id;

  const trabajo = await prisma.trabajos.findFirst({
    where: { id: data.trabajoId, usuarioId: userId, estado: 'ACEPTADO', convocatoria: { activa: true } },
    select: {
      id: true,
      referencia_pago: true,
      usuario: {
        select: { nombre: true, apellidoP: true, apellidoM: true, curp: true, rfc: true, numero_control: true },
      },
    },
  });
  if (!trabajo) return resultadoError('Trabajo no encontrado');

  const usuario = trabajo.usuario;

  try {
    // Con factura y sin RFC registrado, el RFC es obligatorio y se guarda en el perfil
    if (data.requiereFactura && !usuario.rfc) {
      if (!data.rfc) return resultadoError('Debes proporcionar tu RFC para la factura');

      await prisma.usuarios.update({ where: { id: userId }, data: { rfc: data.rfc } });
      usuario.rfc = data.rfc;
    }

    // Se permite generar cuantas referencias haga falta, salvo que la anterior ya esté pagada
    if (trabajo.referencia_pago) {
      const anterior = await consultarReferencia(trabajo.referencia_pago, usuario);
      if (anterior.pagada) return resultadoError('Este trabajo ya está pagado');
    }

    const { referencia } = await solicitarReferencia(usuario, { requiereFactura: data.requiereFactura });

    await prisma.trabajos.update({
      where: { id: trabajo.id },
      data: { referencia_pago: referencia },
    });
  } catch (error) {
    if (error.code === 'P2002') {
      const campo = error.meta?.target?.includes?.('rfc') ? 'El RFC ya está registrado' : 'La referencia ya está asignada a otro trabajo';
      return resultadoError(campo);
    }
    console.error('[generarReferenciaPago]', error);
    return resultadoError('No se pudo generar la referencia de pago');
  }

  revalidatePath('/author');
  return resultadoOk('Referencia de pago generada', { trabajoId: trabajo.id });
}
