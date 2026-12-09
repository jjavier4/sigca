import 'server-only';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { crearToken } from '@/lib/tokens';
import { sendEmail, emailVerificacionCuenta } from '@/lib/email';

export const ROLES_ASIGNABLES = {
  ADMIN: ['COMITE', 'REVISOR'],
  COMITE: ['REVISOR', 'AUTOR'],
};

export function puedeAdministrar(rolActor, rolObjetivo) {
  return (ROLES_ASIGNABLES[rolActor] ?? []).includes(rolObjetivo);
}

const mensajeEmailDuplicado = 'El correo electrónico ya está registrado';

// El id (año-RFC-nnn) solo choca entre homónimos con el mismo RFC cuando la secuencia ya dio la vuelta
const intentosGenerarId = 3;

function esEmailDuplicado(error) {
  return [].concat(error.meta?.target ?? []).join(',').includes('email');
}

// El RFC sin homoclave puede repetirse entre homónimos: solo el correo debe ser único
export async function registrarUsuario(datos, rolAsignado, { verificado = false } = {}) {
  const email = datos.email.toLowerCase();
  const rfc = datos.rfc;

  const porEmail = await prisma.usuarios.findUnique({ where: { email }, select: { id: true } });
  if (porEmail) return { error: mensajeEmailDuplicado };

  const password = await bcrypt.hash(datos.password, 10);

  let id;
  for (let intento = 1; ; intento++) {
    [{ id }] = await prisma.$queryRaw`SELECT generar_usuario_id(${rfc}) as id`;
    try {
      await prisma.usuarios.create({
        data: {
          id,
          nombre: datos.nombre,
          apellidoP: datos.apellidoP,
          apellidoM: datos.apellidoM,
          email,
          password,
          rol: rolAsignado,
          activa: verificado,
          rfc,
        },
      });
      break;
    } catch (error) {
      if (error.code !== 'P2002') throw error;
      if (esEmailDuplicado(error)) return { error: mensajeEmailDuplicado };
      if (intento >= intentosGenerarId) {
        return { error: 'No se pudo completar el registro. Por favor, intenta nuevamente.' };
      }
    }
  }

  const nombreCompleto = `${datos.nombre} ${datos.apellidoP} ${datos.apellidoM}`;
  if (verificado) return { usuario: { id, email, nombre: nombreCompleto } };

  const token = await crearToken(email, 'VERIFICACION');
  const { html, text } = emailVerificacionCuenta({ nombreCompleto, token });

  try {
    const resultado = await sendEmail({
      to: email,
      subject: 'Verifica tu correo electrónico - SIGCA',
      html,
      text,
    });
    if (!resultado.success) {
      console.error('Error al enviar email de verificación:', resultado.error);
    }
  } catch (error) {
    console.error('Error al enviar email de verificación:', error);
  }

  return { usuario: { id, email, nombre: nombreCompleto } };
}
