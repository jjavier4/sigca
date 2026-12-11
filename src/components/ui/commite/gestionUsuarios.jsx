'use client';
import React, { useState } from 'react';
import { ListChecks } from 'lucide-react';
import RowUser from '@/components/ui/utils/rowUser';
import Alert from '@/components/ui/utils/alert';
import ModalConfirm from '@/components/ui/utils/modalConfirm';
import useAccion from '@/hooks/useAccion';
import { cambiarBloqueo, borrarReferencia } from '@/actions/usuarios';

function mensajeBloqueo(usuario) {
    if (!usuario) return '';
    const persona = `${usuario.nombre} (${usuario.email})`;
    return usuario.bloqueada
        ? `Se desbloqueará la cuenta de ${persona}. Podrá volver a iniciar sesión.`
        : `Se bloqueará la cuenta de ${persona}. No podrá volver a iniciar sesión mientras esté bloqueada.`;
}

export default function GestionUsuarios({ usuarios }) {
    const [usuarioACambiar, setUsuarioACambiar] = useState(null);
    const [usuarioReferencia, setUsuarioReferencia] = useState(null);
    const [trabajoReferencia, setTrabajoReferencia] = useState('');
    const { ejecutar, pendiente, alerta } = useAccion();

    const confirmarCambio = async () => {
        await ejecutar(() =>
            cambiarBloqueo({ email: usuarioACambiar.email, bloqueada: !usuarioACambiar.bloqueada })
        );
        setUsuarioACambiar(null);
    };

    // Si el autor tiene un solo trabajo con referencia, ya viene elegido
    const abrirBorrarReferencia = (usuario) => {
        const trabajos = usuario.trabajosConReferencia;
        setTrabajoReferencia(trabajos.length === 1 ? trabajos[0].id : '');
        setUsuarioReferencia(usuario);
    };

    const cerrarBorrarReferencia = () => {
        setUsuarioReferencia(null);
        setTrabajoReferencia('');
    };

    const confirmarBorrarReferencia = async () => {
        await ejecutar(() =>
            borrarReferencia({ email: usuarioReferencia.email, trabajoId: trabajoReferencia })
        );
        cerrarBorrarReferencia();
    };

    return (
        <div>
            <ModalConfirm
                abierto={usuarioReferencia !== null}
                titulo="Borrar referencia de pago"
                mensaje={
                    usuarioReferencia
                        ? `Elige el trabajo de ${usuarioReferencia.nombre} (${usuarioReferencia.email}) cuya referencia se borrará; podrá generar una nueva para ese trabajo. No se cancela en el sistema de pagos: si ya pagó, debe resolverlo finanzas.`
                        : ''
                }
                textoConfirmar="Borrar"
                peligro
                cargando={pendiente}
                confirmarDeshabilitado={!trabajoReferencia}
                onConfirmar={confirmarBorrarReferencia}
                onCancelar={cerrarBorrarReferencia}
            >
                <label htmlFor="trabajo-referencia" className="mt-4 block text-sm font-semibold text-gray-700">
                    Trabajo
                </label>
                <select
                    id="trabajo-referencia"
                    value={trabajoReferencia}
                    onChange={(evento) => setTrabajoReferencia(evento.target.value)}
                    disabled={pendiente}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                    <option value="">Selecciona un trabajo</option>
                    {usuarioReferencia?.trabajosConReferencia.map((trabajo) => (
                        <option key={trabajo.id} value={trabajo.id}>
                            {trabajo.titulo} — {trabajo.vigente ? `vigente hasta ${trabajo.vencimiento}` : `vencida (${trabajo.vencimiento})`}
                        </option>
                    ))}
                </select>
            </ModalConfirm>
            <ModalConfirm
                abierto={usuarioACambiar !== null}
                titulo={usuarioACambiar?.bloqueada ? 'Desbloquear cuenta' : 'Bloquear cuenta'}
                mensaje={mensajeBloqueo(usuarioACambiar)}
                textoConfirmar={usuarioACambiar?.bloqueada ? 'Desbloquear' : 'Bloquear'}
                peligro={!usuarioACambiar?.bloqueada}
                cargando={pendiente}
                onConfirmar={confirmarCambio}
                onCancelar={() => setUsuarioACambiar(null)}
            />
            <Alert {...alerta} />            
            {usuarios.length === 0 ? (
                <div className="bg-white text-gray-600 rounded-lg shadow-md overflow-hidden">
                    <div className="text-center py-12 px-6">
                        <ListChecks className="mx-auto mb-4 h-16 w-16 text-gray-400" />
                        <p className="text-gray-500 text-lg">
                            No hay usuarios registrados.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="bg-white text-gray-600 rounded-lg shadow-md overflow-hidden">
                    <div className="overflow-x-auto">
                        <h2 className="text-3xl font-bold text-gray-800 mb-6 p-4">Gestionar Usuarios COMITE</h2>
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Identificador</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nombre</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rol</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {usuarios.map((usuario) => (
                                    <RowUser
                                        key={usuario.id}
                                        id={usuario.id}
                                        name={usuario.nombre}
                                        email={usuario.email}
                                        role={usuario.rol}
                                        bloqueada={usuario.bloqueada}
                                        onDelete={() => setUsuarioACambiar(usuario)}
                                        trabajosConReferencia={usuario.trabajosConReferencia}
                                        onBorrarReferencia={() => abrirBorrarReferencia(usuario)}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
