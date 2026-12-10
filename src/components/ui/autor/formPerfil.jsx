'use client';
import React, { useState } from 'react';
import { IdCard, Hash, FileText, AlertTriangle } from 'lucide-react';
import FormLabelInput from '@/components/ui/form/FormLabelInput';
import Alert from '@/components/ui/utils/alert';
import useAccion from '@/hooks/useAccion';
import { actualizarPerfil } from '@/actions/perfil';
import { esHomoclaveValida, normalizarRfc } from '@/utils/rfc';

const campos = [
  {
    clave: 'numeroControl',
    titulo: 'Número de control (opcional)',
    nota: 'Si eres alumno.',
    placeholder: '12345678',
    maxLength: '8',
    inputMode: 'numeric',
    limpiar: (valor) => valor.replace(/\D/g, ''),
    esValido: (valor) => /^\d{8}$/.test(valor),
    error: 'El número de control debe tener 8 dígitos',
    icono: Hash,
  },
  {
    clave: 'numeroProfesor',
    titulo: 'Número de profesor (opcional)',
    nota: 'Si eres profesor.',
    placeholder: 'Número de profesor',
    maxLength: '20',
    limpiar: (valor) => valor.toUpperCase(),
    esValido: (valor) => /^[A-Z0-9]{1,20}$/.test(valor),
    error: 'El número de profesor solo admite letras y números (máximo 20)',
    icono: Hash,
  },
  {
    clave: 'homoclave',
    titulo: 'Homoclave (opcional)',
    nota: 'Solo si eres externo y requieres factura.',
    placeholder: 'XY1',
    maxLength: '3',
    limpiar: normalizarRfc,
    esValido: esHomoclaveValida,
    error: 'La homoclave debe tener 3 letras o números. Ejemplo: XY1',
    icono: FileText,
  },
];

export default function FormPerfil({ rfc, datosIniciales }) {
  const [valores, setValores] = useState(datosIniciales);
  // Últimos datos guardados: un campo vacío no los borra
  const [guardados, setGuardados] = useState(datosIniciales);
  const { ejecutar, pendiente, alerta, mostrar } = useAccion();

  const seConservara = (clave) => !valores[clave] && Boolean(guardados[clave]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const invalido = campos.find(({ clave, esValido }) => valores[clave] && !esValido(valores[clave]));
    if (invalido) {
      mostrar('error', invalido.error);
      return;
    }

    const conservados = campos.filter(({ clave }) => seConservara(clave));
    const resultado = await ejecutar(() => actualizarPerfil(valores));
    if (!resultado?.ok) return;

    setGuardados((anteriores) => {
      const nuevos = { ...anteriores };
      for (const { clave } of campos) if (valores[clave]) nuevos[clave] = valores[clave];
      return nuevos;
    });

    if (conservados.length > 0) {
      const nombres = conservados.map(({ titulo }) => titulo.replace(' (opcional)', '').toLowerCase());
      mostrar('warning', `Perfil actualizado. Se enviaron vacíos y se conservó el último dato guardado: ${nombres.join(', ')}.`);
    }
  };

  return (
    <div className="min-h-screen bg-white rounded-lg py-8">
      <Alert {...alerta} />

      <div className="max-w-2xl mx-auto px-4">
        <form onSubmit={handleSubmit} className=" p-6 space-y-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            Información Editable
          </h2>
          <p className="text-gray-600 mt-1">
            Consulta y corrige los datos que capturaste al generar una referencia de pago.
          </p>

          <div>
            <p className="block text-sm font-semibold text-gray-500 mb-2">RFC sin homoclave</p>
            <div className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-lg px-3 py-3">
              <IdCard className="text-gray-500 shrink-0" size={20} />
              <span className="text-gray-800 font-medium">{rfc}</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">No se puede modificar.</p>
          </div>

          {campos.map(({ clave, titulo, nota, placeholder, maxLength, inputMode, limpiar, icono: Icono }) => (
            <div key={clave} className="space-y-1">
              <FormLabelInput
                title={titulo}
                children={<Icono className="absolute left-3 top-3 text-gray-500" size={20} />}
                type="text"
                value={valores[clave]}
                change={(e) => setValores({ ...valores, [clave]: limpiar(e.target.value) })}
                placeholder={placeholder}
                maxLength={maxLength}
                inputMode={inputMode}
                required={false}
              />
              {seConservara(clave) ? (
                <p className="flex items-start gap-1 text-xs text-amber-700">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  Este campo se enviará vacío y se conservará el último dato guardado ({guardados[clave]}).
                </p>
              ) : (
                <p className="text-xs text-gray-500">{nota}</p>
              )}
            </div>
          ))}

          <div className="pt-4">
            <button
              type="submit"
              disabled={pendiente}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 rounded-lg transition-all duration-300"
            >
              {pendiente ? 'Actualizando...' : 'Guardar Cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
