# Plan de pruebas unitarias — SIGCA

Herramienta: **Vitest 5** + Testing Library (para componentes y hooks).
Las pruebas van junto al archivo que prueban: `rubrica.js` → `rubrica.test.js`.
`.test.js` corre en entorno **node**; `.test.jsx` corre en **jsdom**.

---

## Paso 0 — Instalación y configuración

### 0.1 Instalar dependencias de desarrollo

```bash
npm install -D vitest@^5.1.0 @vitest/coverage-v8@^5.1.0 vite@^8 @vitejs/plugin-react@^6 jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom
```

| Paquete | Uso |
|---|---|
| `vitest` | Runner de pruebas (`describe`, `it`, `expect`, `vi.mock`, fake timers) |
| `vite` | Vitest 5 lo pide como *peer dependency*; hay que instalarlo explícitamente |
| `@vitest/coverage-v8` | Reporte de cobertura |
| `@vitejs/plugin-react` | Transformar JSX de los componentes |
| `jsdom` | DOM simulado para `.test.jsx` |
| `@testing-library/react` + `@testing-library/dom` | Renderizar componentes / `renderHook` (v16 soporta React 19) |
| `@testing-library/user-event` | Simular escritura, clics y selección como un usuario |
| `@testing-library/jest-dom` | Matchers como `toBeInTheDocument`, `toBeDisabled` |

> Requisito: Node `^22.12` o `>=24` (local: 24.21; Docker: `node:22`, ambos válidos).

### 0.2 Crear `vitest.config.mjs` (raíz)

```js
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const rutaSrc = fileURLToPath(new URL('./src', import.meta.url));
const serverOnlyVacio = fileURLToPath(new URL('./test/server-only.js', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': rutaSrc,                     // mismo alias que jsconfig.json
      'server-only': serverOnlyVacio,   // fuera de Next este import lanza error
    },
  },
  test: {
    globalSetup: ['./test/global-setup.js'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/app/**', 'src/**/*.test.{js,jsx}'],
    },
    projects: [
      {
        extends: true,
        test: { name: 'unit', environment: 'node', include: ['src/**/*.test.js'] },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.jsx'],
          setupFiles: ['./test/setup-dom.js'],
        },
      },
    ],
  },
});
```

### 0.3 Archivos de soporte en `test/`

`test/server-only.js` — módulo vacío que sustituye a `server-only`:
```js
export {};
```

`test/global-setup.js` — zona horaria fija para que las fechas den lo mismo en Mac y en CI:
```js
export default function () {
  process.env.TZ = 'UTC';
}
```

`test/setup-dom.js` — matchers de jest-dom y limpieza del DOM entre pruebas:
```js
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => cleanup());
```

### 0.4 Scripts en `package.json`

```json
"test": "vitest",
"test:run": "vitest run",
"test:coverage": "vitest run --coverage"
```

- `npm test` → modo watch mientras desarrollas.
- `npm run test:run` → una sola corrida (CI).
- `npm run test:coverage` → genera `/coverage` (ya está en `.gitignore`).

### 0.5 Prueba de humo

Crear `src/lib/rubrica.test.js` con una sola prueba (`calcularPorcentaje(1, [10])` → `100`) y correr `npm run test:run` para confirmar que el alias `@/`, `server-only` y el entorno funcionan.

### 0.6 (Opcional, al final) CI

Agregar en `cloudbuild.yaml` un paso `npm ci && npm run test:run` antes del build de la imagen.

---

## Punto 1 — Calificaciones (lógica pura, sin mocks)

### 1.1 `src/lib/rubrica.js` → `calcularPorcentaje(totalCriterios, valores)`
Archivo: `src/lib/rubrica.test.js`
- [x] Todos los criterios en 10 → `100`
- [x] Todos en 0 → `0`
- [x] Mezcla `[10, 8, 6]` con 3 criterios → `80`
- [x] `totalCriterios = 0` → `0` (sin división entre cero)
- [x] Menos valores que criterios (`3` criterios, `[10, 10]`) → `66.66…` (documenta que lo no evaluado cuenta como 0)
- [x] Resultado con decimales periódicos (`[8, 6, 6]`) → comparar con `toBeCloseTo`

### 1.2 `src/lib/rubrica.js` → constantes
- [x] `PUNTAJES_RUBRICA` es `[10, 8, 6, 0]`
- [x] `PUNTAJE_MAXIMO_POR_CRITERIO` es `10` (protege contra cambios accidentales)

### 1.3 `src/lib/evaluacion.js` → `calcularPromedio(asignaciones)`
Archivo: `src/lib/evaluacion.test.js`
- [x] Arreglo vacío → `null`
- [x] Una sola asignación → su calificación
- [x] Varias (`85, 90, 77`) → `84`
- [x] Redondeo a 2 decimales (`[80, 85, 86]` → `83.67`)
- [x] Caso borde de `toFixed` (valores que terminan en `…5`) para dejar documentado el redondeo
- [x] Calificaciones `null` se ignoran
- [x] Todas las calificaciones `null` → `null` (hoy devuelve `NaN`)

### 1.4 `src/lib/evaluacion.js` → `asignacionesPendientes(asignaciones)`
- [x] Asignación activa → pendiente
- [x] Asignación inactiva con `calificacion: null` → pendiente
- [x] Asignación inactiva calificada → no pendiente
- [x] Arreglo vacío → `[]`

### 1.5 `src/lib/evaluacion.js` → `anioActualPrefijo()`
- [x] Con `vi.setSystemTime(new Date('2026-05-10'))` → `'2026-'`

### 1.6 `src/utils/evaluacion.js` → `superaUmbral(valor)` y constantes
Archivo: `src/utils/evaluacion.test.js`
- [x] `29.99` → `false`; `30` → `true`; `30.01` → `true`
- [x] `0` → `false`
- [x] `null` y `undefined` → `false`
- [x] `umbralIaPlagio` es `30` y `maxAsignacionesRevisor` es `4`

---

## Punto 2 — Validación de formularios (esquemas Zod)

Archivo único: `src/lib/validation.test.js`, con un `describe` por esquema.
Patrón: `schema.safeParse(datos)` → revisar `success` y el `message`/`path` del primer issue.
Usar `it.each` para las tablas de casos inválidos.

### 2.1 `registroSchema`
- [x] Registro válido con RFC y válido con CURP
- [x] Cada campo obligatorio vacío o solo con espacios (`nombre`, `apellidoP`, `apellidoM`) → "Falta …"
- [x] Campos de más de 100 caracteres → mensaje de máximo
- [x] `email` inválido; `email` con mayúsculas y espacios → se normaliza a minúsculas sin espacios
- [x] `tipoIdentificacion` distinto de `rfc`/`curp` → "Tipo de identificación no válido"
- [x] Tipo `rfc` sin RFC → error en `path: ['rfc']`; RFC mal formado → mensaje de formato
- [x] Tipo `curp` sin CURP → error en `path: ['curp']`; CURP mal formado → mensaje de formato
- [x] RFC en minúsculas → se acepta (se transforma a mayúsculas)
- [x] Contraseña de 5 → error; 6 → ok; 72 → ok; 73 → error
- [x] `numero_control` de 7, 8 y 9 dígitos; vacío → `null`
- [x] `rol` fuera de `ROLES` → "Rol no válido"

### 2.2 `solicitudEmailSchema`
- [x] Correo válido / inválido / ausente
- [x] Correo de más de 254 caracteres

### 2.3 `actualizarPasswordSchema`
- [x] Contraseñas que coinciden → ok
- [x] No coinciden → "Las contraseñas no coinciden" en `path: ['confirmPassword']`
- [x] Token vacío → error

### 2.4 `actualizarPerfilSchema`
- [x] `numeroControl` de 8 dígitos → ok; vacío → `null`; con letras → error

### 2.5 `bloqueoUsuarioSchema`
- [x] `bloqueada` ausente o no booleano → error

### 2.6 `invitacionesSchema`
- [x] Lista vacía → "Debe proporcionar al menos un revisor"
- [x] 51 revisores → error de máximo
- [x] Revisor sin nombre o con correo inválido

### 2.7 `crearConvocatoriaSchema` y `actualizarConvocatoriaSchema`
- [x] Fechas válidas → ok
- [x] Formato distinto de `AAAA-MM-DD` (`10/05/2026`) → error de formato
- [x] Mes o día fuera de rango (`2027-13-01`, `2027-02-32`) → error
- [x] Día que no existe en el mes (`2027-02-30`, `2027-04-31`) → error
- [x] Cierre anterior al inicio → error en `path: ['fecha_cierre']`
- [x] Cierre igual al inicio → ok
- [x] `actualizar…` sin `id` → error

### 2.8 `crearCriterioSchema`
- [x] `grupo` fuera de `DIFUSION`/`DIVULGACION` → error
- [x] `descripcion_puntaje` con 3 o 5 elementos → error; con 4 → ok
- [x] Una descripción vacía dentro del arreglo → error

### 2.9 `datosTrabajoSchema`
- [x] Sin `coautores` → toma `[]` por defecto
- [x] 11 coautores → "No puede haber más de 10 coautores"
- [x] Coautor con correo inválido
- [x] `tipo` inválido

### 2.10 `analisisIASchema`
- [x] `nvl_ia`/`nvl_plagio` en `-1`, `0`, `100`, `101`
- [x] Valor como string (`'50'`) → "debe ser un número"

### 2.11 `aceptarTrabajoSchema`
- [x] `presencial` ausente o no booleano → error

### 2.12 `crearAsignacionesSchema`
- [x] Arreglo vacío → error
- [x] Revisores duplicados → "No se pueden asignar revisores duplicados"
- [x] 11 revisores → error de máximo

### 2.13 `evaluarAsignacionSchema`
- [x] Respuestas válidas (`10, 8, 6, 0`) → ok
- [x] Respuesta `7` → "Cada respuesta debe valer 10, 8, 6 o 0"
- [x] Respuesta como string (`'10'`) → error
- [x] Comentario vacío o solo espacios → error
- [x] Comentario de más de 5000 caracteres → error

---

## Punto 3 — Utilidades sin BD

### 3.1 `src/lib/actions.js`
Archivo: `src/lib/actions.test.js`
- [ ] `resultadoOk(message, extra)` → `{ ok: true, message, ...extra }`
- [ ] `resultadoError(error)` → `{ ok: false, error }`
- [ ] `validarDatos(schema, datos)` válido → `{ data }` con los datos transformados
- [ ] `validarDatos` inválido → `{ error }` con el **primer** mensaje del esquema
- [ ] `autorizarAccion(roles)` con `vi.mock('@/lib/auth-utils')`:
  - [ ] sin sesión → "No autenticado"
  - [ ] rol no incluido → "No autorizado"
  - [ ] rol incluido → `{ session }`
  - [ ] sin `roles` → cualquier usuario autenticado pasa

### 3.2 `src/lib/rate-limit.js`
Archivo: `src/lib/rate-limit.test.js` (con `vi.mock('next/headers')` y `vi.useFakeTimers()`)
- [ ] `consumir`: dentro del límite → `permitido: true`; al superarlo → `false`
- [ ] `consumir`: `reintentarEn` devuelve los segundos restantes
- [ ] `consumir`: al pasar la ventana (`vi.advanceTimersByTime`) el contador se reinicia
- [ ] `excedido`: no cuenta un intento nuevo; `true` solo si se alcanzó el límite y la ventana sigue vigente
- [ ] `reiniciar`: borra la clave
- [ ] `ipDe`: `x-forwarded-for` con varias IPs → la primera; solo `x-real-ip`; sin cabeceras → `'desconocida'`; objeto plano y objeto `Headers`
- [ ] `limitarPeticion`: devuelve `null` dentro del límite y una respuesta 429 con `Retry-After` al superarlo
- [ ] Limpiar el store entre pruebas (`globalThis.__rateLimitStore.clear()` en `beforeEach`)

### 3.3 `src/lib/storage.js` → `esPdf(buffer)`
Archivo: `src/lib/storage.test.js`
- [ ] Buffer que empieza con `%PDF-` → `true`
- [ ] Buffer de otro tipo (`PK…`, texto) → `false`
- [ ] Buffer vacío o de menos de 5 bytes → `false`

### 3.4 `src/lib/archivos.js` → `leerPdf(archivo)`
Archivo: `src/lib/archivos.test.js` (usar `new File([...], 'x.pdf')`, disponible en Node 24)
- [ ] Valor que no es `File` → "No se proporcionó ningún archivo"
- [ ] Extensión `.docx` → "Solo se permiten archivos PDF"
- [ ] Extensión `.PDF` en mayúsculas → se acepta
- [ ] Más de 10 MB → error de tamaño
- [ ] `.pdf` cuyo contenido no es PDF → "El archivo no es un PDF válido"
- [ ] PDF válido → `{ buffer }`

### 3.5 `src/utils/fechas.js`
Archivo: `src/utils/fechas.test.js` (entradas siempre en ISO con `Z`)
- [ ] `formatearDiaCalendario('2026-03-01T00:00:00Z')` → "1 de marzo de 2026" (usa UTC, no se recorre de día)
- [ ] `formatearDiaInstitucion` con la misma fecha → "28 de febrero de 2026" (hora de México)
- [ ] `formatearFechaHora` incluye hora y minutos en hora de México
- [ ] `formatearDiaCorto` → formato corto de mes
- [ ] `formatearDiaISO` → `'AAAA-MM-DD'`

> Nota: las cadenas exactas dependen del ICU de Node. Si cambian entre versiones, comparar con `toMatch(/marzo/)` en vez de la cadena completa.

---

## Punto 4 — Reglas del dictamen y evaluación (requiere refactor previo)

Hoy estas reglas no se exportan y viven en archivos que importan Prisma, Puppeteer y nodemailer.

### 4.0 Refactor (se hace antes de las pruebas)
Crear `src/lib/reglasDictamen.js` (puro, sin `prisma`) y mover ahí:
- `validarEnRevision(trabajo)` ← `src/actions/dictamenes.js`
- `validarEvaluaciones(trabajo, accion)` ← `src/actions/dictamenes.js`
- `validarAceptacion(trabajo)` ← la cadena de `??` dentro de `aceptarTrabajo`
- `validarRechazo(trabajo)` ← las condiciones dentro de `rechazarTrabajo`
- `respuestaCompleta(idsRespondidos, criterios)` ← `src/actions/asignaciones.js` (`evaluarAsignacion`)

Exportar `construirDictamen` desde `src/lib/dictamen.js` (o moverlo a `reglasDictamen.js` junto con las plantillas de correo).

### 4.1 `validarEnRevision(trabajo)`
Archivo: `src/lib/reglasDictamen.test.js`
- [ ] `null` → "Trabajo no encontrado"
- [ ] Estado `ACEPTADO` o `RECHAZADO` → "Este trabajo ya fue resuelto"
- [ ] Estado distinto de `EN_REVISION` → mensaje de niveles de IA/plagio
- [ ] `nvl_ia` o `nvl_plagio` en `null` → mensaje de niveles
- [ ] Trabajo en revisión con niveles → `null`

### 4.2 `validarEvaluaciones(trabajo, accion)`
- [ ] Sin pendientes → `null`
- [ ] Con pendientes → mensaje con "Faltan X de Y" y el verbo (`aceptar`/`rechazar`)

### 4.3 `validarAceptacion(trabajo)`
- [ ] Supera umbral de IA o plagio → "solo puede rechazarse"
- [ ] Sin asignaciones → "debe tener al menos una asignación"
- [ ] Asignaciones pendientes → error de evaluaciones
- [ ] Todo en orden → `null`
- [ ] Orden de prioridad de los errores (el primero que aplica gana)

### 4.4 `validarRechazo(trabajo)`
- [ ] Con asignaciones pendientes → error
- [ ] Sin asignaciones y sin superar umbral → "solo puede rechazarse si supera el umbral"
- [ ] Sin asignaciones y supera umbral → `null`
- [ ] Con asignaciones completas → `null`

### 4.5 `respuestaCompleta(idsRespondidos, criterios)`
- [ ] Mismos IDs → `true`
- [ ] Falta un criterio → `false`
- [ ] Un ID extra o de otro grupo → `false`
- [ ] Misma cantidad pero IDs distintos → `false`

### 4.6 `construirDictamen(trabajo, opciones)`
- [ ] `ACEPTADO` presencial → `modalidad: 'Presencial'`, asunto "Trabajo Aceptado", archivo `Dictamen_Aceptacion_<id>.pdf`
- [ ] `ACEPTADO` virtual → `modalidad: 'Virtual'`
- [ ] `RECHAZADO` con asignaciones → motivo por evaluación y calificación visible
- [ ] `RECHAZADO` sin asignaciones → motivo por umbral y `calificacion: null`
- [ ] Sin coautores → `'Sin coautores'`; con coautores → nombres separados por coma
- [ ] Comentario vacío → `'Sin comentarios'` y numeración desde 1
- [ ] Nombre completo armado con nombre y apellidos
- [ ] Fecha fija con `vi.setSystemTime` para que `anio` y `fecha` sean deterministas

---

## Punto 5 — Componentes y hooks (jsdom + Testing Library)

Las server actions se mockean con `vi.mock('@/actions/…')` para no tocar BD.

### 5.1 `src/hooks/useAccion.js`
Archivo: `src/hooks/useAccion.test.jsx` (con `renderHook` y `vi.useFakeTimers()`)
- [ ] Acción con `{ ok: true, message }` → alerta `success` con ese mensaje
- [ ] `{ ok: true }` sin mensaje → "Operación realizada"
- [ ] `{ ok: false, error }` → alerta `error` con ese mensaje
- [ ] Acción que lanza excepción → mensaje genérico de error inesperado
- [ ] `pendiente` es `true` durante la ejecución y `false` al terminar
- [ ] La alerta se oculta a los 3000 ms
- [ ] `ejecutar` resuelve con el resultado de la acción

### 5.2 `src/components/ui/reviewer/cardRubric.jsx`
Archivo: `cardRubric.test.jsx`
- [ ] Sin criterios → muestra el mensaje de "No hay criterios de evaluación configurados"
- [ ] Enviar sin evaluar todos los criterios → "Debes evaluar todos los criterios antes de enviar" y no llama a `onSubmit`
- [ ] Enviar sin comentarios (o solo espacios) → "Debes agregar comentarios…"
- [ ] Al elegir puntajes, el porcentaje mostrado se actualiza
- [ ] Al cambiar una evaluación el error se limpia
- [ ] Envío completo → `onSubmit` recibe `{ id, comentarios (trim), respuestas }`
- [ ] `onCancel` se llama con el botón de regresar

### 5.3 `src/components/ui/auth/registerform.jsx`
- [ ] Muestra RFC o CURP según el tipo de identificación elegido
- [ ] Al enviar llama a `registrarAutor` (mock) con los datos capturados
- [ ] Muestra el error devuelto por la acción
- [ ] El botón se deshabilita mientras `isLoading`

### 5.4 `src/components/ui/auth/resetpasswordform.jsx`
- [ ] Llama a `actualizarPassword` (mock) con token y contraseñas
- [ ] Muestra el error devuelto (p. ej. contraseñas que no coinciden)
- [ ] Tras éxito, el botón queda deshabilitado

### 5.5 `src/components/ui/commite/formConvocatoria.jsx`
- [ ] Llama a `crearConvocatoria` (mock) con título, descripción y fechas
- [ ] Muestra la alerta de éxito o error de `useAccion`
- [ ] El botón se deshabilita mientras `pendiente`

### 5.6 (Opcional) `src/components/ui/commite/rowWorkAssessed.jsx`
- [ ] Con IA o plagio sobre el umbral → se muestra la advertencia y las acciones permitidas (confirmar el comportamiento actual del componente antes de escribir la prueba)

---

## Orden de trabajo

1. Paso 0 (instalación, configuración y prueba de humo)
2. Punto 1 — Calificaciones
3. Punto 2 — Esquemas Zod
4. Punto 3 — Utilidades
5. Punto 4 — Refactor + reglas del dictamen
6. Punto 5 — Componentes y hooks
7. (Opcional) Paso en `cloudbuild.yaml`

Al terminar cada punto: `npm run test:run`, revisar y hacer commit.
