'use client';
import React, { useState } from 'react';
import { Mail, Lock, User, FileText, Loader2 } from 'lucide-react';
import FormLabelInput from '@/components/ui/form/FormLabelInput';
import Alert from '@/components/ui/utils/alert';
import useAccion from '@/hooks/useAccion';
import { crearUsuario } from '@/actions/usuarios';
import { normalizarRfc, esRfcSinHomoclaveValido, ayudaRfc, mensajeRfcInvalido } from '@/utils/rfc';

const USUARIO_VACIO = {
    nombre: '',
    apellidoP: '',
    apellidoM: '',
    email: '',
    rfc: '',
    password: '',
    confirmPassword: '',
    rol: 'REVISOR',
};

function errorDelFormulario(datos) {
    if (datos.password !== datos.confirmPassword) return 'Las contraseñas no coinciden';
    if (datos.password.length < 6) return 'La contraseña debe tener al menos 6 caracteres';
    if (!esRfcSinHomoclaveValido(datos.rfc)) return mensajeRfcInvalido;
    return null;
}

export default function FormUsuario() {
    const [datos, setDatos] = useState(USUARIO_VACIO);
    const { ejecutar, pendiente, alerta } = useAccion();

    const handleSubmit = async (e) => {
        e.preventDefault();

        const error = errorDelFormulario(datos);
        if (error) {
            await ejecutar(async () => ({ ok: false, error }));
            return;
        }

        const resultado = await ejecutar(() =>
            crearUsuario({
                nombre: datos.nombre,
                apellidoP: datos.apellidoP,
                apellidoM: datos.apellidoM,
                email: datos.email,
                rfc: normalizarRfc(datos.rfc),
                password: datos.password,
                rol: datos.rol,
            })
        );

        if (resultado?.ok) setDatos(USUARIO_VACIO);
    };

    return (
        <div className='flex flex-col items-center w-full sm:w-1/2 mx-auto p-6 bg-white rounded-lg shadow-md'>
            <h2 className="text-3xl font-bold text-gray-800 mb-6">Agregar Nuevo Usuario</h2>
            <Alert {...alerta} />
            <form onSubmit={handleSubmit} className="space-y-4 w-full" >
                <FormLabelInput
                    title={"Nombre"}
                    children={<User className="absolute left-3 top-3 text-black" size={20} />}
                    type={"text"} value={datos.nombre}
                    change={(e) => setDatos({ ...datos, nombre: e.target.value })}
                    placeholder={"Juan"}
                    required={true}
                />
                <FormLabelInput
                    title={"Apellido Paterno"}
                    children={<User className="absolute left-3 top-3 text-black" size={20} />}
                    type={"text"} value={datos.apellidoP}
                    change={(e) => setDatos({ ...datos, apellidoP: e.target.value })}
                    placeholder={"Perez"}
                    required={true}
                />

                <FormLabelInput
                    title={"Apellido Materno"}
                    children={<User className="absolute left-3 top-3 text-black" size={20} />}
                    type={"text"} value={datos.apellidoM}
                    change={(e) => setDatos({ ...datos, apellidoM: e.target.value })}
                    placeholder={"Perez"}
                    required={true}
                />

                <FormLabelInput
                    title={"Email"}
                    children={<Mail className="absolute left-3 top-3 text-black" size={20} />}
                    type={"email"} value={datos.email}
                    change={(e) => setDatos({ ...datos, email: e.target.value })}
                    placeholder={"tu@email.com"}
                    required={true}
                />
                <div className="space-y-1">
                    <FormLabelInput
                        title="RFC sin homoclave"
                        children={<FileText className="absolute left-3 top-3 text-black" size={20} />}
                        type="text"
                        value={datos.rfc}
                        change={(e) => setDatos({ ...datos, rfc: normalizarRfc(e.target.value) })}
                        placeholder="PAJA850101"
                        required={true}
                        maxLength="10"
                    />
                    <p className="text-xs text-gray-500">{ayudaRfc}</p>
                </div>
                <FormLabelInput
                    title={"Contraseña"}
                    children={<Lock className="absolute left-3 top-3 text-black" size={20} />}
                    type={"password"} value={datos.password}
                    change={(e) => setDatos({ ...datos, password: e.target.value })}
                    placeholder={"••••••••"}
                    required={true}
                />

                <FormLabelInput
                    title={"Confirmar Contraseña"}
                    children={<Lock className="absolute left-3 top-3 text-black" size={20} />}
                    type={"password"} value={datos.confirmPassword}
                    change={(e) => setDatos({ ...datos, confirmPassword: e.target.value })}
                    placeholder={"••••••••"}
                    required={true}
                />
                <div>
                    <label className="block text-sm font-medium text-black mb-2" >
                        Rol del Usuario
                    </label>

                    <select
                        value={datos.rol}
                        onChange={(e) => setDatos({ ...datos, rol: e.target.value })}
                        className="w-full pl-2 pr-4 py-3 border text-black rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                    >
                        <option value="REVISOR">Revisor</option>
                        <option value="AUTOR">Autor</option>
                    </select>
                </div>

                <button
                    type="submit"
                    disabled={pendiente}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 rounded-lg transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer"
                >
                    {pendiente ?
                        <>
                            <Loader2 size={20} className=" text-white  animate-spin" />
                            Registrando
                        </>
                        : 'Registrar Usuario'}
                </button>
            </form>
        </div>
    )
}
