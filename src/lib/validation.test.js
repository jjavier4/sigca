import { describe, it, expect } from 'vitest';
import {
  registroSchema,
  solicitudEmailSchema,
  actualizarPasswordSchema,
  actualizarPerfilSchema,
  bloqueoUsuarioSchema,
  invitacionesSchema,
  crearConvocatoriaSchema,
  actualizarConvocatoriaSchema,
  crearCriterioSchema,
  datosTrabajoSchema,
  analisisIASchema,
  aceptarTrabajoSchema,
  crearAsignacionesSchema,
  evaluarAsignacionSchema,
} from '@/lib/validation';

//Utilidades

/** Devuelve el primer issue de Zod ({ message, path }) o null si los datos son válidos. */
function primerError(schema, datos) {
  const resultado = schema.safeParse(datos);
  if (resultado.success) return null;
  const [issue] = resultado.error.issues;
  return { message: issue.message, path: issue.path };
}

function datosValidos(schema, datos) {
  const resultado = schema.safeParse(datos);
  expect(resultado.success, JSON.stringify(resultado.error?.issues)).toBe(true);
  return resultado.data;
}

const repetir = (caracter, veces) => caracter.repeat(veces);

const rfcValido = 'GOMJ800101AB1';
const curpValido = 'GOMJ800101HDFRRN09';

//2.1 registroSchema

describe('registroSchema', () => {
  const base = {
    nombre: 'Juan',
    apellidoP: 'Gómez',
    apellidoM: 'Martínez',
    email: 'juan@example.com',
    tipoIdentificacion: 'rfc',
    rfc: rfcValido,
    password: 'secreto1',
  };

  it('acepta un registro válido con RFC', () => {
    datosValidos(registroSchema, base);
  });

  it('acepta un registro válido con CURP', () => {
    datosValidos(registroSchema, { ...base, tipoIdentificacion: 'curp', rfc: null, curp: curpValido });
  });

  it.each([
    ['nombre', 'Falta el nombre'],
    ['apellidoP', 'Falta el apellido paterno'],
    ['apellidoM', 'Falta el apellido materno'],
  ])('%s vacío → "%s"', (campo, mensaje) => {
    expect(primerError(registroSchema, { ...base, [campo]: '' })).toEqual({ message: mensaje, path: [campo] });
  });

  it.each(['nombre', 'apellidoP', 'apellidoM'])('%s con solo espacios se rechaza', (campo) => {
    expect(primerError(registroSchema, { ...base, [campo]: '   ' })?.path).toEqual([campo]);
  });

  it.each(['nombre', 'apellidoP', 'apellidoM'])('%s ausente se rechaza', (campo) => {
    const { [campo]: _omitido, ...sinCampo } = base;
    expect(primerError(registroSchema, sinCampo)?.path).toEqual([campo]);
  });

  it('nombre de 100 caracteres se acepta y de 101 se rechaza', () => {
    datosValidos(registroSchema, { ...base, nombre: repetir('a', 100) });
    expect(primerError(registroSchema, { ...base, nombre: repetir('a', 101) })?.message).toBe(
      'El nombre no puede superar 100 caracteres'
    );
  });

  it('quita espacios alrededor del nombre', () => {
    expect(datosValidos(registroSchema, { ...base, nombre: '  Juan  ' }).nombre).toBe('Juan');
  });

  it('email inválido → "El correo electrónico no es válido"', () => {
    expect(primerError(registroSchema, { ...base, email: 'juan@' })?.message).toBe(
      'El correo electrónico no es válido'
    );
  });

  it('normaliza el email a minúsculas y sin espacios', () => {
    expect(datosValidos(registroSchema, { ...base, email: '  Juan@Example.COM ' }).email).toBe('juan@example.com');
  });

  it('tipoIdentificacion distinto de rfc/curp se rechaza', () => {
    expect(primerError(registroSchema, { ...base, tipoIdentificacion: 'ine' })?.message).toBe(
      'Tipo de identificación no válido'
    );
  });

  describe('RFC', () => {
    it('tipo rfc sin RFC → error en rfc', () => {
      expect(primerError(registroSchema, { ...base, rfc: null })).toEqual({
        message: 'Debes proporcionar tu RFC',
        path: ['rfc'],
      });
    });

    it.each(['GOMJ800101AB', 'GOMJ800101AB12', 'GOM1800101AB1', 'GOMJ8001A1AB1'])(
      'RFC mal formado (%s) se rechaza',
      (rfc) => {
        expect(primerError(registroSchema, { ...base, rfc })?.path).toEqual(['rfc']);
      }
    );

    it('RFC en minúsculas se acepta y se guarda en mayúsculas', () => {
      expect(datosValidos(registroSchema, { ...base, rfc: rfcValido.toLowerCase() }).rfc).toBe(rfcValido);
    });

    it('con tipo rfc no se valida el CURP', () => {
      datosValidos(registroSchema, { ...base, curp: 'basura' });
    });
  });

  describe('CURP', () => {
    const conCurp = { ...base, tipoIdentificacion: 'curp', rfc: null };

    it('tipo curp sin CURP → error en curp', () => {
      expect(primerError(registroSchema, conCurp)).toEqual({ message: 'Debes proporcionar tu CURP', path: ['curp'] });
    });

    it.each(['GOMJ800101HDFRRN0', 'GOMJ800101XDFRRN09', 'GOMJ800101HDFRRN0A'])(
      'CURP mal formado (%s) se rechaza',
      (curp) => {
        expect(primerError(registroSchema, { ...conCurp, curp })?.path).toEqual(['curp']);
      }
    );

    it('CURP en minúsculas se acepta y se guarda en mayúsculas', () => {
      expect(datosValidos(registroSchema, { ...conCurp, curp: curpValido.toLowerCase() }).curp).toBe(curpValido);
    });
  });

  describe('contraseña', () => {
    it.each([
      [5, false],
      [6, true],
      [72, true],
      [73, false],
    ])('de %i caracteres → válida: %s', (largo, valida) => {
      const error = primerError(registroSchema, { ...base, password: repetir('a', largo) });
      expect(error === null).toBe(valida);
    });

    it('ausente → "La contraseña es obligatoria"', () => {
      const { password: _omitida, ...sinPassword } = base;
      expect(primerError(registroSchema, sinPassword)?.message).toBe('La contraseña es obligatoria');
    });
  });

  describe('numero_control', () => {
    it.each(['1234567', '123456789', '1234567a'])('"%s" se rechaza', (numero_control) => {
      expect(primerError(registroSchema, { ...base, numero_control })?.message).toBe(
        'El número de control debe tener 8 dígitos'
      );
    });

    it('8 dígitos se acepta', () => {
      expect(datosValidos(registroSchema, { ...base, numero_control: '12345678' }).numero_control).toBe('12345678');
    });

    it.each(['', undefined, null])('%j se convierte en null', (numero_control) => {
      expect(datosValidos(registroSchema, { ...base, numero_control }).numero_control).toBeNull();
    });
  });

  it('rol fuera de la lista → "Rol no válido"', () => {
    expect(primerError(registroSchema, { ...base, rol: 'SUPERUSUARIO' })?.message).toBe('Rol no válido');
  });

  it.each(['AUTOR', 'REVISOR', 'COMITE', 'ADMIN'])('rol %s se acepta', (rol) => {
    datosValidos(registroSchema, { ...base, rol });
  });
});

// ── 2.2 solicitudEmailSchema ────────────────────────────────────────────────

describe('solicitudEmailSchema', () => {
  it('acepta un correo válido', () => {
    datosValidos(solicitudEmailSchema, { email: 'a@b.mx' });
  });

  it('correo ausente → "El correo electrónico es obligatorio"', () => {
    expect(primerError(solicitudEmailSchema, {})?.message).toBe('El correo electrónico es obligatorio');
  });

  it('correo inválido se rechaza', () => {
    expect(primerError(solicitudEmailSchema, { email: 'no-es-correo' })?.message).toBe(
      'El correo electrónico no es válido'
    );
  });

  it('correo de más de 254 caracteres → "demasiado largo"', () => {
    const email = `${repetir('a', 250)}@b.mx`;
    expect(primerError(solicitudEmailSchema, { email })?.message).toBe('El correo electrónico es demasiado largo');
  });
});

//2.3 actualizarPasswordSchema ────────────────────────────────────────────

describe('actualizarPasswordSchema', () => {
  const base = { token: 'abc123', password: 'secreto1', confirmPassword: 'secreto1' };

  it('acepta contraseñas que coinciden', () => {
    datosValidos(actualizarPasswordSchema, base);
  });

  it('contraseñas distintas → error en confirmPassword', () => {
    expect(primerError(actualizarPasswordSchema, { ...base, confirmPassword: 'otra123' })).toEqual({
      message: 'Las contraseñas no coinciden',
      path: ['confirmPassword'],
    });
  });

  it('token vacío se rechaza', () => {
    expect(primerError(actualizarPasswordSchema, { ...base, token: '' })?.path).toEqual(['token']);
  });

  it('token de más de 200 caracteres se rechaza', () => {
    expect(primerError(actualizarPasswordSchema, { ...base, token: repetir('a', 201) })?.path).toEqual(['token']);
  });

  it('contraseña corta se rechaza aunque coincida', () => {
    expect(primerError(actualizarPasswordSchema, { ...base, password: '123', confirmPassword: '123' })?.message).toBe(
      'La contraseña debe tener al menos 6 caracteres'
    );
  });
});

// ── 2.4 actualizarPerfilSchema ──────────────────────────────────────────────

describe('actualizarPerfilSchema', () => {
  it('8 dígitos se acepta', () => {
    expect(datosValidos(actualizarPerfilSchema, { numeroControl: '12345678' }).numeroControl).toBe('12345678');
  });

  it('vacío se convierte en null', () => {
    expect(datosValidos(actualizarPerfilSchema, { numeroControl: '' }).numeroControl).toBeNull();
  });

  it('con letras se rechaza', () => {
    expect(primerError(actualizarPerfilSchema, { numeroControl: '1234abcd' })?.message).toBe(
      'El número de control debe tener 8 dígitos'
    );
  });
});

// ── 2.5 bloqueoUsuarioSchema ────────────────────────────────────────────────

describe('bloqueoUsuarioSchema', () => {
  it('acepta email y booleano', () => {
    datosValidos(bloqueoUsuarioSchema, { email: 'a@b.mx', bloqueada: true });
  });

  it.each([undefined, 'true', 1])('bloqueada = %j se rechaza', (bloqueada) => {
    expect(primerError(bloqueoUsuarioSchema, { email: 'a@b.mx', bloqueada })?.message).toBe(
      'El estado de bloqueo es obligatorio'
    );
  });
});

// ── 2.6 invitacionesSchema ──────────────────────────────────────────────────

describe('invitacionesSchema', () => {
  const revisor = { nombre: 'Ana', correo: 'ana@b.mx' };

  it('acepta una lista válida', () => {
    datosValidos(invitacionesSchema, { revisores: [revisor] });
  });

  it('lista vacía → "Debe proporcionar al menos un revisor"', () => {
    expect(primerError(invitacionesSchema, { revisores: [] })?.message).toBe('Debe proporcionar al menos un revisor');
  });

  it('sin lista → "Debe proporcionar al menos un revisor"', () => {
    expect(primerError(invitacionesSchema, {})?.message).toBe('Debe proporcionar al menos un revisor');
  });

  it('50 revisores se aceptan y 51 se rechazan', () => {
    datosValidos(invitacionesSchema, { revisores: Array(50).fill(revisor) });
    expect(primerError(invitacionesSchema, { revisores: Array(51).fill(revisor) })?.message).toBe(
      'No se pueden invitar más de 50 revisores a la vez'
    );
  });

  it('revisor sin nombre se rechaza', () => {
    expect(primerError(invitacionesSchema, { revisores: [{ ...revisor, nombre: '' }] })?.path).toEqual([
      'revisores',
      0,
      'nombre',
    ]);
  });

  it('revisor con correo inválido se rechaza', () => {
    expect(primerError(invitacionesSchema, { revisores: [{ ...revisor, correo: 'ana' }] })?.path).toEqual([
      'revisores',
      0,
      'correo',
    ]);
  });
});

// ── 2.7 crearConvocatoriaSchema / actualizarConvocatoriaSchema ──────────────

describe('crearConvocatoriaSchema', () => {
  const base = {
    titulo: 'CIIDiCI 2027',
    descripcion: 'Convocatoria anual',
    fecha_inicio: '2027-01-10',
    fecha_cierre: '2027-03-10',
  };

  it('acepta fechas válidas', () => {
    datosValidos(crearConvocatoriaSchema, base);
  });

  it('cierre igual al inicio se acepta', () => {
    datosValidos(crearConvocatoriaSchema, { ...base, fecha_cierre: base.fecha_inicio });
  });

  it('cierre anterior al inicio → error en fecha_cierre', () => {
    expect(primerError(crearConvocatoriaSchema, { ...base, fecha_cierre: '2027-01-09' })).toEqual({
      message: 'La fecha de cierre no puede ser anterior a la fecha de inicio',
      path: ['fecha_cierre'],
    });
  });

  it.each(['10/01/2027', '2027-1-10', '2027-01-10T00:00:00'])('formato %s se rechaza', (fecha_inicio) => {
    expect(primerError(crearConvocatoriaSchema, { ...base, fecha_inicio })?.message).toBe(
      'La fecha de inicio debe tener el formato AAAA-MM-DD'
    );
  });

  it.each(['2027-13-01', '2027-00-10', '2027-02-32'])('fecha inexistente %s se rechaza', (fecha_inicio) => {
    expect(primerError(crearConvocatoriaSchema, { ...base, fecha_inicio })?.message).toBe(
      'La fecha de inicio no es una fecha válida'
    );
  });

  // Date.parse('2027-02-30') no da NaN: el motor lo recorre al 2 de marzo
  it.each(['2027-02-30', '2027-02-31', '2027-04-31'])('día que no existe en el mes (%s) se rechaza', (fecha_inicio) => {
    expect(primerError(crearConvocatoriaSchema, { ...base, fecha_inicio, fecha_cierre: '2027-12-31' })?.message).toBe(
      'La fecha de inicio no es una fecha válida'
    );
  });

  it('título vacío se rechaza', () => {
    expect(primerError(crearConvocatoriaSchema, { ...base, titulo: ' ' })?.message).toBe('Falta el título');
  });

  it('descripción de más de 5000 caracteres se rechaza', () => {
    expect(primerError(crearConvocatoriaSchema, { ...base, descripcion: repetir('a', 5001) })?.path).toEqual([
      'descripcion',
    ]);
  });
});

describe('actualizarConvocatoriaSchema', () => {
  const base = {
    id: 'conv-1',
    titulo: 'CIIDiCI 2027',
    descripcion: 'Convocatoria anual',
    fecha_inicio: '2027-01-10',
    fecha_cierre: '2027-03-10',
  };

  it('acepta datos válidos', () => {
    datosValidos(actualizarConvocatoriaSchema, base);
  });

  it('sin id se rechaza', () => {
    const { id: _omitido, ...sinId } = base;
    expect(primerError(actualizarConvocatoriaSchema, sinId)?.path).toEqual(['id']);
  });

  it('también valida que el cierre no sea anterior al inicio', () => {
    expect(primerError(actualizarConvocatoriaSchema, { ...base, fecha_cierre: '2026-12-31' })?.path).toEqual([
      'fecha_cierre',
    ]);
  });
});

//2.8 crearCriterioSchema

describe('crearCriterioSchema', () => {
  const base = {
    nombre: 'Originalidad',
    descripcion: 'Qué tan original es la propuesta',
    grupo: 'DIFUSION',
    descripcion_puntaje: ['Excelente', 'Bueno', 'Suficiente', 'Insuficiente'],
  };

  it.each(['DIFUSION', 'DIVULGACION'])('acepta el grupo %s', (grupo) => {
    datosValidos(crearCriterioSchema, { ...base, grupo });
  });

  it('grupo inválido se rechaza', () => {
    expect(primerError(crearCriterioSchema, { ...base, grupo: 'OTRO' })?.message).toBe(
      'Grupo inválido. Debe ser DIFUSION o DIVULGACION'
    );
  });

  it.each([3, 5])('descripcion_puntaje con %i elementos se rechaza', (cantidad) => {
    expect(
      primerError(crearCriterioSchema, { ...base, descripcion_puntaje: Array(cantidad).fill('texto') })?.path
    ).toEqual(['descripcion_puntaje']);
  });

  it('una descripción vacía dentro del arreglo se rechaza', () => {
    expect(
      primerError(crearCriterioSchema, { ...base, descripcion_puntaje: ['a', '', 'c', 'd'] })?.path
    ).toEqual(['descripcion_puntaje', 1]);
  });
});

//2.9 datosTrabajoSchema

describe('datosTrabajoSchema', () => {
  const base = { tituloPropuesta: 'Mi propuesta', tipo: 'DIVULGACION' };
  const coautor = { nombre: 'Luis', email: 'luis@b.mx' };

  it('sin coautores toma un arreglo vacío por defecto', () => {
    expect(datosValidos(datosTrabajoSchema, base).coautores).toEqual([]);
  });

  it('10 coautores se aceptan y 11 se rechazan', () => {
    datosValidos(datosTrabajoSchema, { ...base, coautores: Array(10).fill(coautor) });
    expect(primerError(datosTrabajoSchema, { ...base, coautores: Array(11).fill(coautor) })?.message).toBe(
      'No puede haber más de 10 coautores'
    );
  });

  it('coautor con correo inválido se rechaza', () => {
    expect(primerError(datosTrabajoSchema, { ...base, coautores: [{ ...coautor, email: 'luis' }] })?.path).toEqual([
      'coautores',
      0,
      'email',
    ]);
  });

  it('tipo inválido se rechaza', () => {
    expect(primerError(datosTrabajoSchema, { ...base, tipo: 'POSTER' })?.message).toBe(
      'El tipo de propuesta no es válido'
    );
  });

  it('título vacío se rechaza', () => {
    expect(primerError(datosTrabajoSchema, { ...base, tituloPropuesta: '' })?.message).toBe(
      'Falta el título de la propuesta'
    );
  });
});

//2.10 analisisIASchema

describe('analisisIASchema', () => {
  const base = { trabajoId: 't-1', nvl_ia: 10, nvl_plagio: 20 };

  it.each([
    [-1, false],
    [0, true],
    [100, true],
    [101, false],
  ])('nvl_ia = %i → válido: %s', (nvl_ia, valido) => {
    expect(primerError(analisisIASchema, { ...base, nvl_ia }) === null).toBe(valido);
  });

  it('nvl_plagio fuera de rango → "entre 0 y 100"', () => {
    expect(primerError(analisisIASchema, { ...base, nvl_plagio: 150 })?.message).toBe(
      'El nivel de plagio debe estar entre 0 y 100'
    );
  });

  it('valor como texto → "debe ser un número"', () => {
    expect(primerError(analisisIASchema, { ...base, nvl_ia: '50' })?.message).toBe('El nivel de IA debe ser un número');
  });
});

// 2.11 aceptarTrabajoSchema

describe('aceptarTrabajoSchema', () => {
  it.each([true, false])('presencial = %s se acepta', (presencial) => {
    datosValidos(aceptarTrabajoSchema, { trabajoId: 't-1', presencial });
  });

  it.each([undefined, 'si'])('presencial = %j se rechaza', (presencial) => {
    expect(primerError(aceptarTrabajoSchema, { trabajoId: 't-1', presencial })?.message).toBe(
      'La modalidad debe ser presencial o virtual'
    );
  });
});

//2.12 crearAsignacionesSchema

describe('crearAsignacionesSchema', () => {
  const ids = (cantidad) => Array.from({ length: cantidad }, (_, i) => `rev-${i}`);

  it('acepta revisores distintos', () => {
    datosValidos(crearAsignacionesSchema, { trabajoId: 't-1', revisoresIds: ids(3) });
  });

  it('arreglo vacío se rechaza', () => {
    expect(primerError(crearAsignacionesSchema, { trabajoId: 't-1', revisoresIds: [] })?.message).toBe(
      'Debe proporcionar al menos un revisor'
    );
  });

  it('revisores duplicados se rechazan', () => {
    expect(
      primerError(crearAsignacionesSchema, { trabajoId: 't-1', revisoresIds: ['rev-1', 'rev-1'] })?.message
    ).toBe('No se pueden asignar revisores duplicados');
  });

  it('10 revisores se aceptan y 11 se rechazan', () => {
    datosValidos(crearAsignacionesSchema, { trabajoId: 't-1', revisoresIds: ids(10) });
    expect(primerError(crearAsignacionesSchema, { trabajoId: 't-1', revisoresIds: ids(11) })?.message).toBe(
      'No se pueden asignar tantos revisores a la vez'
    );
  });
});

//2.13 evaluarAsignacionSchema

describe('evaluarAsignacionSchema', () => {
  const base = {
    id: 'asig-1',
    comentarios: 'Buen trabajo',
    respuestas: { c1: 10, c2: 8, c3: 6, c4: 0 },
  };

  it('acepta respuestas con puntajes válidos', () => {
    datosValidos(evaluarAsignacionSchema, base);
  });

  it.each([7, 9, 5, 11])('respuesta %i se rechaza', (valor) => {
    expect(primerError(evaluarAsignacionSchema, { ...base, respuestas: { c1: valor } })?.message).toBe(
      'Cada respuesta debe valer 10, 8, 6 o 0'
    );
  });

  it('respuesta como texto se rechaza', () => {
    expect(primerError(evaluarAsignacionSchema, { ...base, respuestas: { c1: '10' } })?.message).toBe(
      'Las respuestas deben ser números'
    );
  });

  it('sin respuestas → "Debes evaluar todos los criterios antes de enviar"', () => {
    const { respuestas: _omitidas, ...sinRespuestas } = base;
    expect(primerError(evaluarAsignacionSchema, sinRespuestas)?.message).toBe(
      'Debes evaluar todos los criterios antes de enviar'
    );
  });

  it('comentario vacío o solo espacios se rechaza', () => {
    expect(primerError(evaluarAsignacionSchema, { ...base, comentarios: '   ' })?.message).toBe(
      // texto() siempre antepone "Falta": con nombres en plural queda "Falta los comentarios"
      'Falta los comentarios'
    );
  });

  it('comentario de más de 5000 caracteres se rechaza', () => {
    expect(primerError(evaluarAsignacionSchema, { ...base, comentarios: repetir('a', 5001) })?.message).toBe(
      'Los comentarios no puede superar 5000 caracteres'
    );
  });
});
