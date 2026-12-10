'use client';

import { useState, useEffect } from 'react';
import { Mail, Lock, User, FileText, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import FormLabelInput from '@/components/ui/form/FormLabelInput';
import Alert from '@/components/ui/utils/alert';
import { registrarAutor } from '@/actions/auth';
import { normalizarRfc, esRfcSinHomoclaveValido, ayudaRfc, mensajeRfcInvalido } from '@/utils/rfc';

export default function Registerform() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [registerData, setRegisterData] = useState({
        nombre: '',
        apellidoP: '',
        apellidoM: '',
        email: '',
        rfc: '',
        password: '',
        confirmPassword: '',
    });
    useEffect(() => {
        if (error || success) {
            const timer = setTimeout(() => {
                setError('');
                setSuccess('');
            }, 5000);
            setIsLoading(false);
            return () => clearTimeout(timer);
        }
    }, [error, success]);
    const handleRegister = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        setSuccess('');

        if (registerData.password !== registerData.confirmPassword) {
            setError('Las contraseñas no coinciden');
            setIsLoading(false);
            return;
        }

        if (registerData.password.length < 6) {
            setError('La contraseña debe tener al menos 6 caracteres');
            setIsLoading(false);
            return;
        }

        if (!esRfcSinHomoclaveValido(registerData.rfc)) {
            setError(mensajeRfcInvalido);
            setIsLoading(false);
            return;
        }

        function capitalizarPrimeraLetra(str) {
            if (!str) return ""; // Manejar cadenas vacías o nulas
            return str.charAt(0).toUpperCase() + str.slice(1);
        }
        const dataRegister = {
            nombre: capitalizarPrimeraLetra(registerData.nombre.trim()),
            apellidoP: capitalizarPrimeraLetra(registerData.apellidoP.trim()),
            apellidoM: capitalizarPrimeraLetra(registerData.apellidoM.trim()),
            email: registerData.email,
            rfc: normalizarRfc(registerData.rfc),
            password: registerData.password,
        }
        try {
            const resultado = await registrarAutor(dataRegister);
            if (!resultado.ok) {
                setError(resultado.error || 'Error al registrar usuario');
                return;
            }
            setSuccess(resultado.message);
            setRegisterData({
                nombre: '',
                apellidoP: '',
                apellidoM: '',
                email: '',
                rfc: '',
                password: '',
                confirmPassword: '',
            });

            setTimeout(() => {
                setSuccess('');
            }, 5000);

        } catch (err) {
            setError(err.message || 'Error al registrar usuario');
        } finally {
            setIsLoading(false);
        }
    };
    return (
        <div className="max-w-md w-full">
            <Alert
                type={error ? 'error' : 'success'}
                message={error || success}
                isVisible={error || success}
            />

            <form onSubmit={handleRegister} className="space-y-4">
                <FormLabelInput
                    title="Nombre"
                    children={<User className="absolute left-3 top-3 text-black" size={20} />}
                    type="text"
                    value={registerData.nombre}
                    change={(e) => setRegisterData({ ...registerData, nombre: e.target.value })}
                    placeholder="Juan"
                    required={true}
                />

                <FormLabelInput
                    title="Apellido Paterno"
                    children={<User className="absolute left-3 top-3 text-black" size={20} />}
                    type="text"
                    value={registerData.apellidoP}
                    change={(e) => setRegisterData({ ...registerData, apellidoP: e.target.value })}
                    placeholder="Pérez"
                    required={true}
                />

                <FormLabelInput
                    title="Apellido Materno"
                    children={<User className="absolute left-3 top-3 text-black" size={20} />}
                    type="text"
                    value={registerData.apellidoM}
                    change={(e) => setRegisterData({ ...registerData, apellidoM: e.target.value })}
                    placeholder="García"
                    required={true}
                />

                <FormLabelInput
                    title="Email"
                    children={<Mail className="absolute left-3 top-3 text-black" size={20} />}
                    type="email"
                    value={registerData.email}
                    change={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                    placeholder="tu@email.com"
                    required={true}
                />

                <div className="space-y-1">
                    <FormLabelInput
                        title="RFC sin homoclave"
                        children={<FileText className="absolute left-3 top-3 text-black" size={20} />}
                        type="text"
                        value={registerData.rfc}
                        change={(e) => setRegisterData({ ...registerData, rfc: normalizarRfc(e.target.value) })}
                        placeholder="PAJA850101"
                        required={true}
                        maxLength="10"
                    />
                    <p className="text-xs text-gray-500">{ayudaRfc}</p>
                </div>

                <FormLabelInput
                    title="Contraseña"
                    children={<Lock className="absolute left-3 top-3 text-black" size={20} />}
                    type="password"
                    value={registerData.password}
                    change={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                    placeholder="••••••••"
                    required={true}
                />

                <FormLabelInput
                    title="Confirmar Contraseña"
                    children={<Lock className="absolute left-3 top-3 text-black" size={20} />}
                    type="password"
                    value={registerData.confirmPassword}
                    change={(e) => setRegisterData({ ...registerData, confirmPassword: e.target.value })}
                    placeholder="••••••••"
                    required={true}
                />

                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 rounded-lg transition-all duration-300"
                >
                    {isLoading ? 'Registrando...' : success ? '¡Registrado!' : 'Registrarse'}
                </button>
            </form>
        </div>
    )
}
