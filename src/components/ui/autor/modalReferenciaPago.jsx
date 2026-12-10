'use client';
import React, { useActionState, useEffect, useState } from 'react';
import Link from 'next/link';
import { Coins, X, AlertCircle, Loader2, FileText, IdCard, Hash } from 'lucide-react';
import FormLabelInput from '@/components/ui/form/FormLabelInput';
import { obtenerDatosFiscales, generarReferenciaPago } from '@/actions/referenciaPago';
import { basePath } from '@/utils/basePath.mjs';
import { normalizarRfc } from '@/utils/rfc';

const homoclavePattern = '[A-Z0-9]{3}';
const numeroControlPattern = '[0-9]{8}';
const numeroProfesorPattern = '[A-Z0-9]{1,20}';

const opcionesTipoUsuario = [
  { valor: 'externo', etiqueta: 'Externo' },
  { valor: 'alumno', etiqueta: 'Alumno' },
  { valor: 'profesor', etiqueta: 'Profesor' },
];

// Mensaje propio del navegador cuando el campo no coincide con su pattern; el servidor vuelve a validar con zod
const mensajeInvalido = (mensaje) => ({
  onInvalid: (e) => e.target.setCustomValidity(mensaje),
  onInput: (e) => e.target.setCustomValidity(''),
});

export default function ModalReferenciaPago({ trabajo, onClose, onGenerada }) {
  const [datos, setDatos] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [requiereFactura, setRequiereFactura] = useState(false);
  const [homoclave, setHomoclave] = useState('');
  const [tipoUsuario, setTipoUsuario] = useState('');
  const [numeroControl, setNumeroControl] = useState('');
  const [numeroProfesor, setNumeroProfesor] = useState('');
  const [resultado, formAction, pendiente] = useActionState(generarReferenciaPago, null);

  // Los datos fiscales se piden solo al abrir el modal, no al renderizar las cards
  useEffect(() => {
    let cancelado = false;
    obtenerDatosFiscales(trabajo.id)
      .then((resultado) => {
        if (cancelado) return;
        if (resultado?.ok) setDatos(resultado.datos);
        else setErrorCarga(resultado?.error ?? 'No se pudieron obtener tus datos fiscales');
      })
      .catch(() => {
        if (!cancelado) setErrorCarga('No se pudieron obtener tus datos fiscales');
      });
    return () => {
      cancelado = true;
    };
  }, [trabajo.id]);

  // Con la referencia guardada, se descarga el PDF desde el route handler (igual que api/works/[id])
  useEffect(() => {
    if (!resultado?.ok) return;
    const enlace = document.createElement('a');
    enlace.href = `${basePath}/api/user/ref-pay?trabajoId=${encodeURIComponent(resultado.trabajoId)}&download=1`;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    onGenerada();
  }, [resultado, onGenerada]);

  const cargando = !datos && !errorCarga;
  // Solo los externos eligen factura: con ella se envía el RFC completo (rfc + homoclave)
  const esExterno = tipoUsuario === 'externo';
  const conFactura = esExterno && requiereFactura;
  const pedirHomoclave = Boolean(datos) && conFactura && !datos.homoclave;
  const pedirNumeroControl = Boolean(datos) && tipoUsuario === 'alumno' && !datos.numeroControl;
  const pedirNumeroProfesor = Boolean(datos) && tipoUsuario === 'profesor' && !datos.numeroProfesor;
  const numeroRegistrado = {
    alumno: datos?.numeroControl && `Número de control registrado: ${datos.numeroControl}`,
    profesor: datos?.numeroProfesor && `Número de profesor registrado: ${datos.numeroProfesor}`,
  }[tipoUsuario];

  const cerrar = () => {
    if (!pendiente) onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      onClick={cerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Generar referencia de pago"
        className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(evento) => evento.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-blue-900 px-6 py-4 sticky top-0 z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0 p-2 rounded-lg text-white">
              <Coins size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold tracking-wider text-blue-200">
                Referencia de pago
              </p>
              <h2 className="text-white font-semibold leading-snug truncate" title={trabajo.titulo}>
                {trabajo.titulo}
              </h2>
            </div>
          </div>
          <button
            onClick={cerrar}
            disabled={pendiente}
            className="shrink-0 p-2 rounded-lg text-blue-100 hover:text-white hover:bg-white/10 cursor-pointer transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            aria-label="Cerrar"
            title="Cerrar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-6">
          {cargando && (
            <div className="flex items-center justify-center gap-2 py-10 text-gray-600">
              <Loader2 className="animate-spin" size={20} />
              <span className="text-sm">Cargando tus datos fiscales…</span>
            </div>
          )}

          {errorCarga && (
            <div className="bg-red-50 border border-red-200 border-l-4 border-l-red-600 rounded-lg p-3 flex items-start gap-2" role="alert">
              <AlertCircle className="text-red-600 shrink-0 mt-0.5" size={18} />
              <p className="text-red-800 text-sm">{errorCarga}</p>
            </div>
          )}

          {datos && (
            <form className="space-y-5" action={formAction}>
              <input type="hidden" name="trabajoId" value={trabajo.id} />
              {resultado && !resultado.ok && (
                <div className="bg-red-50 border border-red-200 border-l-4 border-l-red-600 rounded-lg p-3 flex items-start gap-2" role="alert">
                  <AlertCircle className="text-red-600 shrink-0 mt-0.5" size={18} />
                  <p className="text-red-800 text-sm">{resultado.error}</p>
                </div>
              )}

              <section>
                <p className="text-sm font-semibold tracking-wider text-gray-500 mb-1.5">
                  Datos fiscales registrados
                </p>
                <dl className="grid grid-cols-1 gap-3">
                  <div className="bg-gray-50 rounded-lg px-3 py-2">
                    <dt className="text-[11px] font-medium uppercase tracking-wider text-gray-500">RFC sin homoclave</dt>
                    <dd className="text-sm text-gray-800 font-medium break-all">{datos.rfc}</dd>
                  </div>
                </dl>
                <p className="text-xs text-gray-500 mt-1.5">
                  ¿Algún dato es incorrecto? Corrígelo en{' '}
                  <Link href="/author/settings" className="text-blue-700 font-medium hover:underline">
                    Mi perfil
                  </Link>
                  .
                </p>
              </section>

              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold tracking-wider text-gray-500 mb-1.5">
                  Tipo de usuario
                </legend>
                <div className="grid grid-cols-3 gap-2">
                  {opcionesTipoUsuario.map(({ valor, etiqueta }) => (
                    <label
                      key={valor}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${
                        tipoUsuario === valor
                          ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                          : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="tipoUsuario"
                        value={valor}
                        required
                        checked={tipoUsuario === valor}
                        onChange={(e) => {
                          setTipoUsuario(e.target.value);
                          if (e.target.value !== 'externo') setRequiereFactura(false);
                        }}
                        className="h-4 w-4 border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      {etiqueta}
                    </label>
                  ))}
                </div>
                {numeroRegistrado && <p className="text-xs text-gray-500">{numeroRegistrado}</p>}
              </fieldset>

              {pedirNumeroControl && (
                <div className="space-y-2">
                  <FormLabelInput
                    title="Número de control"
                    type="text"
                    name="numeroControl"
                    required
                    inputMode="numeric"
                    maxLength="8"
                    pattern={numeroControlPattern}
                    {...mensajeInvalido('El número de control debe tener 8 dígitos')}
                    value={numeroControl}
                    change={(e) => setNumeroControl(e.target.value.replace(/\D/g, ''))}
                    placeholder="20280807"
                  >
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  </FormLabelInput>
                  <p className="text-xs text-gray-500">Se guardará en tu perfil.</p>
                </div>
              )}

              {pedirNumeroProfesor && (
                <div className="space-y-2">
                  <FormLabelInput
                    title="Número de profesor"
                    type="text"
                    name="numeroProfesor"
                    required
                    maxLength="20"
                    pattern={numeroProfesorPattern}
                    {...mensajeInvalido('El número de profesor solo admite letras y números (máximo 20)')}
                    value={numeroProfesor}
                    change={(e) => setNumeroProfesor(e.target.value.toUpperCase())}
                    placeholder="Número de profesor"
                  >
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  </FormLabelInput>
                  <p className="text-xs text-gray-500">Se guardará en tu perfil.</p>
                </div>
              )}

              {esExterno && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      name="requiereFactura"
                      checked={requiereFactura}
                      onChange={(e) => setRequiereFactura(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    Requiero factura
                  </label>

                  {!conFactura && (
                    <p className="text-xs text-gray-500">Se usará tu RFC sin homoclave.</p>
                  )}
                  {conFactura && datos.homoclave && (
                    <p className="text-xs text-gray-500">
                      RFC para la factura: <span className="font-medium text-gray-800">{datos.rfc}{datos.homoclave}</span>
                    </p>
                  )}
                </div>
              )}

              {pedirHomoclave && (
                <div className="space-y-2">
                  <FormLabelInput
                    title="Homoclave"
                    type="text"
                    name="homoclave"
                    required
                    maxLength="3"
                    pattern={homoclavePattern}
                    {...mensajeInvalido('La homoclave debe tener 3 letras o números. Ejemplo: XY1')}
                    value={homoclave}
                    change={(e) => setHomoclave(normalizarRfc(e.target.value))}
                    placeholder="XY1"
                  >
                    <IdCard className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  </FormLabelInput>
                  <p className="text-xs text-gray-500">
                    Últimos 3 caracteres de tu RFC. Para la factura se usará {datos.rfc}{homoclave || '___'}. Se guardará en tu perfil.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={pendiente}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 cursor-pointer disabled:bg-blue-300 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-lg shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2"
              >
                {pendiente
                  ? <><Loader2 className="animate-spin" size={18} /> Generando</>
                  : <><FileText size={18} /> Generar referencia</>}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
