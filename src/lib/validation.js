import { z } from 'zod';
import { PUNTAJES_RUBRICA } from './rubrica';
import { normalizarRfc, rfcSinHomoclaveRegex, homoclaveRegex, esFechaRfcValida } from '@/utils/rfc';

// ── Primitivos ──────────────────────────────────────────────────────────────

const texto = (nombre, max = 100) =>
  z
    .string({ error: `Falta ${nombre.toLowerCase()}` })
    .trim()
    .min(1, `Falta ${nombre.toLowerCase()}`)
    .max(max, `${nombre} no puede superar ${max} caracteres`);

const email = z
  .string({ error: 'El correo electrónico es obligatorio' })
  .trim()
  .toLowerCase()
  .max(254, 'El correo electrónico es demasiado largo')
  .pipe(z.email({ error: 'El correo electrónico no es válido' }));

const fechaDia = (nombre) =>
  z
    .string({ error: `${nombre} es obligatoria` })
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${nombre} debe tener el formato AAAA-MM-DD`)
    // Date.parse('2027-02-30') no da NaN (lo recorre al 2 de marzo): se compara contra la cadena original
    .refine((v) => esDiaExistente(v), `${nombre} no es una fecha válida`);

function esDiaExistente(valor) {
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}
const numeroControl = z
  .string()
  .trim()
  .nullish()
  .refine((v) => !v || /^\d{8}$/.test(v), 'El número de control debe tener 8 dígitos');

const numeroProfesor = z
  .string()
  .trim()
  .toUpperCase()
  .nullish()
  .refine((v) => !v || /^[A-Z0-9]{1,20}$/.test(v), 'El número de profesor solo admite letras y números (máximo 20)');

const vacioANull = (v) => v || null;
// Vacío o ausente → undefined: Prisma no toca el campo y se conserva el último dato guardado
const vacioSeConserva = (v) => v || undefined;

const porcentaje = (nombre) =>
  z
    .number({ error: `${nombre} debe ser un número` })
    .min(0, `${nombre} debe estar entre 0 y 100`)
    .max(100, `${nombre} debe estar entre 0 y 100`);

export const ROLES = ['AUTOR', 'REVISOR', 'COMITE', 'ADMIN'];
export const GRUPOS_RUBRICA = ['DIFUSION', 'DIVULGACION'];

// RFC sin homoclave (10 caracteres); se normaliza antes de validar
const rfcSinHomoclave = z.preprocess(
  normalizarRfc,
  z
    .string({ error: 'Debes proporcionar tu RFC' })
    .min(1, 'Debes proporcionar tu RFC')
    .regex(
      rfcSinHomoclaveRegex,
      'El RFC debe tener 10 caracteres: 4 letras y tu fecha de nacimiento (AAMMDD). Ejemplo: PAJA850101'
    )
    .refine(esFechaRfcValida, 'La fecha de nacimiento del RFC no es válida')
);

// Homoclave opcional; la action decide cuándo es obligatoria
const homoclave = z.preprocess(
  normalizarRfc,
  z
    .string()
    .nullish()
    .refine((v) => !v || homoclaveRegex.test(v), 'La homoclave debe tener 3 letras o números. Ejemplo: XY1')
);

// ── Usuarios ────────────────────────────────────────────────────────────────

export const registroSchema = z.object({
  nombre: texto('El nombre'),
  apellidoP: texto('El apellido paterno'),
  apellidoM: texto('El apellido materno'),
  email,
  rfc: rfcSinHomoclave,
  // bcrypt solo considera los primeros 72 bytes
  password: z
    .string({ error: 'La contraseña es obligatoria' })
    .min(6, 'La contraseña debe tener al menos 6 caracteres')
    .max(72, 'La contraseña no puede superar 72 caracteres'),
  rol: z.enum(ROLES, { error: 'Rol no válido' }).nullish(),
  invitationToken: z.string().max(200).nullish(),
});

// Solicitudes que solo reciben un correo (reset de contraseña, reenvío de verificación)
export const solicitudEmailSchema = z.object({ email });

export const actualizarPasswordSchema = z
  .object({
    token: texto('El token', 200),
    password: z
      .string({ error: 'La contraseña es obligatoria' })
      .min(6, 'La contraseña debe tener al menos 6 caracteres')
      .max(72, 'La contraseña no puede superar 72 caracteres'),
    confirmPassword: z.string({ error: 'Confirma la contraseña' }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  });

// El autor consulta y corrige aquí los datos que capturó al pedir una referencia de pago.
// Un campo vacío no borra el dato: se conserva el último guardado.
export const actualizarPerfilSchema = z.object({
  numeroControl: numeroControl.transform(vacioSeConserva),
  numeroProfesor: numeroProfesor.transform(vacioSeConserva),
  homoclave: homoclave.transform(vacioSeConserva),
});

export const bloqueoUsuarioSchema = z.object({
  email,
  bloqueada: z.boolean({ error: 'El estado de bloqueo es obligatorio' }),
});

// Borrar la referencia de pago de un trabajo de un autor (p. ej. si eligió mal el tipo de usuario)
export const borrarReferenciaSchema = z.object({
  email,
  trabajoId: texto('El trabajo', 255),
});

export const invitacionesSchema = z.object({
  revisores: z
    .array(
      z.object({
        nombre: texto('El nombre del revisor'),
        correo: email,
      }),
      { error: 'Debe proporcionar al menos un revisor' }
    )
    .min(1, 'Debe proporcionar al menos un revisor')
    .max(50, 'No se pueden invitar más de 50 revisores a la vez'),
});

// ── Convocatorias ───────────────────────────────────────────────────────────

const fechasCoherentes = (d, ctx) => {
  if (new Date(d.fecha_cierre) < new Date(d.fecha_inicio)) {
    ctx.addIssue({
      code: 'custom',
      message: 'La fecha de cierre no puede ser anterior a la fecha de inicio',
      path: ['fecha_cierre'],
    });
  }
};

export const crearConvocatoriaSchema = z
  .object({
    titulo: texto('El título', 200),
    descripcion: texto('La descripción', 5000),
    // el handler les concatena la hora, por eso solo se acepta AAAA-MM-DD
    fecha_inicio: fechaDia('La fecha de inicio'),
    fecha_cierre: fechaDia('La fecha de cierre'),
  })
  .superRefine(fechasCoherentes);

export const actualizarConvocatoriaSchema = z
  .object({
    id: texto('El ID de convocatoria', 50),
    titulo: texto('El título', 200),
    descripcion: texto('La descripción', 5000),
    fecha_inicio: fechaDia('La fecha de inicio'),
    fecha_cierre: fechaDia('La fecha de cierre'),
  })
  .superRefine(fechasCoherentes);

// ── Rúbricas ────────────────────────────────────────────────────────────────

export const crearCriterioSchema = z.object({
  nombre: texto('El nombre', 200),
  descripcion: texto('La descripción', 2000),
  grupo: z.enum(GRUPOS_RUBRICA, { error: 'Grupo inválido. Debe ser DIFUSION o DIVULGACION' }),
  descripcion_puntaje: z
    .array(texto('Las descripciones de puntaje', 1000), {
      error: 'descripcion_puntaje debe ser un array de 4 elementos (10, 8, 6, 0 puntos)',
    })
    .length(4, 'descripcion_puntaje debe ser un array de 4 elementos (10, 8, 6, 0 puntos)'),
});

// ── Trabajos ────────────────────────────────────────────────────────────────

const coautorSchema = z.object({
  id: z.string().max(100).optional(),
  nombre: texto('El nombre del coautor'),
  email,
});

export const datosTrabajoSchema = z.object({
  tituloPropuesta: texto('El título de la propuesta', 200),
  tipo: z.enum(GRUPOS_RUBRICA, { error: 'El tipo de propuesta no es válido' }),
  coautores: z.array(coautorSchema).max(10, 'No puede haber más de 10 coautores').default([]),
});

export const analisisIASchema = z.object({
  trabajoId: texto('El ID del trabajo', 50),
  nvl_ia: porcentaje('El nivel de IA'),
  nvl_plagio: porcentaje('El nivel de plagio'),
});

export const aceptarTrabajoSchema = z.object({
  trabajoId: texto('El ID del trabajo', 50),
  presencial: z.boolean({ error: 'La modalidad debe ser presencial o virtual' }),
});

// ── Asignaciones ────────────────────────────────────────────────────────────

export const crearAsignacionesSchema = z.object({
  trabajoId: texto('El trabajo', 50),
  revisoresIds: z
    .array(texto('El revisor', 50), { error: 'Debe proporcionar al menos un revisor' })
    .min(1, 'Debe proporcionar al menos un revisor')
    .max(10, 'No se pueden asignar tantos revisores a la vez')
    .refine((ids) => new Set(ids).size === ids.length, 'No se pueden asignar revisores duplicados'),
});

export const evaluarAsignacionSchema = z.object({
  id: texto('El ID de asignación', 50),
  comentarios: texto('Los comentarios', 5000),
  respuestas: z.record(
    z.string(),
    z
      .number({ error: 'Las respuestas deben ser números' })
      .refine((valor) => PUNTAJES_RUBRICA.includes(valor), 'Cada respuesta debe valer 10, 8, 6 o 0'),
    { error: 'Debes evaluar todos los criterios antes de enviar' }
  ),
});

// ── Referencia de pago ──────────────────────────────────────────────────────

export const tiposUsuario = ['externo', 'alumno', 'profesor'];

export const referenciaPagoSchema = z.object({
  trabajoId: texto('El trabajo', 255),
  tipoUsuario: z.enum(tiposUsuario, { error: 'Selecciona el tipo de usuario' }),
  numeroControl: numeroControl.transform(vacioANull),
  numeroProfesor: numeroProfesor.transform(vacioANull),
  // Solo cuentan para externos: con factura se envía el RFC completo (rfc + homoclave)
  requiereFactura: z.boolean(),
  homoclave: homoclave.transform(vacioANull),
});

// Fecha dd/mm/aaaa del WS → Date a medianoche UTC (así la guarda Prisma en una columna DATE)
const fechaWs = (nombre) =>
  z
    .string({ error: `Falta ${nombre}` })
    .trim()
    .regex(/^\d{2}\/\d{2}\/\d{4}$/, `${nombre} debe tener el formato dd/mm/aaaa`)
    .transform((valor) => valor.split('/').reverse().join('-'))
    .refine(esDiaExistente, `${nombre} no es una fecha válida`)
    .transform((valor) => new Date(`${valor}T00:00:00Z`));

const textoWs = (nombre) => z.string({ error: `Falta ${nombre}` }).trim().min(1, `Falta ${nombre}`).max(255);

// Respuesta del WS de referencias; los campos de más se descartan
export const respuestaWsReferenciaSchema = z
  .object({
    referencia: z.coerce
      .string({ error: 'Falta la referencia' })
      .trim()
      .regex(/^\d{1,64}$/, 'La referencia debe tener solo dígitos (máximo 64)'),
    concepto: textoWs('el concepto'),
    nombre: textoWs('el nombre'),
    monto: z.coerce.number({ error: 'El monto debe ser un número' }).positive('El monto debe ser mayor a 0'),
    montoLetra: textoWs('el monto con letra'),
    emision: fechaWs('La fecha de emisión'),
    vencimiento: fechaWs('La fecha de vencimiento'),
  })
  .refine((d) => d.vencimiento >= d.emision, {
    message: 'El vencimiento no puede ser anterior a la emisión',
    path: ['vencimiento'],
  });
