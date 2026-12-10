'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, Lock, User, FileText, Loader2, CheckCircle } from 'lucide-react';
import FormLabelInput from '@/components/ui/form/FormLabelInput';
import Alert from '@/components/ui/utils/alert';
import { registrarRevisor } from '@/actions/auth';
import { normalizarRfc, esRfcSinHomoclaveValido, ayudaRfc, mensajeRfcInvalido } from '@/utils/rfc';

const LOGIN_PATH = '/login';

const INITIAL_STATE = {
  nombre: '',
  apellidoP: '',
  apellidoM: '',
  rfc: '',
  password: '',
  confirmPassword: '',
};

const userIcon = <User className="absolute left-3 top-3 text-black" size={20} />;
const mailIcon = <Mail className="absolute left-3 top-3 text-black" size={20} />;
const lockIcon = <Lock className="absolute left-3 top-3 text-black" size={20} />;
const fileIcon = <FileText className="absolute left-3 top-3 text-black" size={20} />;

function validar(form) {
  if (form.password !== form.confirmPassword) return 'Las contraseñas no coinciden';
  if (form.password.length < 6) return 'La contraseña debe tener al menos 6 caracteres';
  if (!esRfcSinHomoclaveValido(form.rfc)) return mensajeRfcInvalido;
  return null;
}

export default function RegisterRevisorForm({ token, email }) {
  const router = useRouter();
  const [form, setForm] = useState(INITIAL_STATE);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => router.replace(LOGIN_PATH), 3000);
    return () => clearTimeout(timer);
  }, [success, router]);

  const update = (field, transform = (v) => v) => (e) =>
    setForm({ ...form, [field]: transform(e.target.value) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const errorValidacion = validar(form);
    if (errorValidacion) {
      setError(errorValidacion);
      return;
    }

    setIsLoading(true);
    try {
      const resultado = await registrarRevisor({
        nombre: form.nombre.trim(),
        apellidoP: form.apellidoP.trim(),
        apellidoM: form.apellidoM.trim(),
        email,
        rfc: normalizarRfc(form.rfc),
        password: form.password,
        invitationToken: token,
      });

      if (!resultado.ok) {
        setError(resultado.error || 'Error al registrar revisor');
        return;
      }

      setForm(INITIAL_STATE);
      setSuccess(resultado.message);
    } catch {
      setError('Error de conexión. Intenta nuevamente.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Alert type={error ? 'error' : 'success'} message={error || success} isVisible={!!(error || success)} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormLabelInput title="Nombre" children={userIcon} type="text" value={form.nombre} change={update('nombre')} placeholder="Juan" required />
        <FormLabelInput title="Apellido Paterno" children={userIcon} type="text" value={form.apellidoP} change={update('apellidoP')} placeholder="Pérez" required />
        <FormLabelInput title="Apellido Materno" children={userIcon} type="text" value={form.apellidoM} change={update('apellidoM')} placeholder="García" required />
        <FormLabelInput title="Email" children={mailIcon} type="email" value={email} change={() => {}} disabled />

        <div className="space-y-1">
          <FormLabelInput title="RFC sin homoclave" children={fileIcon} type="text" value={form.rfc} change={update('rfc', normalizarRfc)} placeholder="PAJA850101" required maxLength="10" />
          <p className="text-xs text-gray-500">{ayudaRfc}</p>
        </div>

        <FormLabelInput title="Contraseña" children={lockIcon} type="password" value={form.password} change={update('password')} placeholder="••••••••" required />
        <FormLabelInput title="Confirmar Contraseña" children={lockIcon} type="password" value={form.confirmPassword} change={update('confirmPassword')} placeholder="••••••••" required />

        <button
          type="submit"
          disabled={isLoading || !!success}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 rounded-lg transition-all duration-300 flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Registrando...
            </>
          ) : (
            <>
              <CheckCircle className="w-5 h-5" />
              Registrarse como Revisor
            </>
          )}
        </button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-gray-600">
          ¿Ya tienes cuenta?{' '}
          <Link href={LOGIN_PATH} className="text-blue-600 hover:text-blue-700 font-semibold">
            Inicia sesión aquí
          </Link>
        </p>
      </div>
    </>
  );
}