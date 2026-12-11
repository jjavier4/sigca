import React from 'react'
import Link from 'next/link'
export default function RowUser({id, name, email, role, bloqueada, onEdit, onDelete, trabajosConReferencia = [], onBorrarReferencia}) {
    // Solo los autores con al menos una referencia guardada muestran "Borrar referencia"
    const mostrarBorrarReferencia = role === 'AUTOR' && trabajosConReferencia.length > 0 && onBorrarReferencia;

    return (
        <tr>
            <td className="px-6 py-4 whitespace-nowrap">{id}</td>
            <td className="px-6 py-4 whitespace-nowrap">{name}</td>
            <td className="px-6 py-4 whitespace-nowrap">{email}</td>
            <td className="px-6 py-4 whitespace-nowrap">
                <span className={`px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 ${role === "AUTOR" ? "text-green-800" :"text-blue-800"}`}>
                    {role}
                </span>
            </td>
            <td className="px-6 py-4 whitespace-nowrap w-1/8 ">
                <div className="flex items-center gap-2">
                    <button onClick={onDelete} className={`w-full rounded border p-1 inline-flex items-center justify-center text-white ${bloqueada ? 'bg-green-600  hover:bg-green-800 border-green-600' : 'bg-red-600 hover:bg-red-800 border border-red-600'} cursor-pointer`}>
                        {bloqueada ? 'Desbloquear Cuenta' : 'Bloquear Cuenta'}
                    </button>
                    {mostrarBorrarReferencia && (
                        <button onClick={onBorrarReferencia} className="w-full rounded border p-1 inline-flex items-center justify-center text-white bg-amber-600 hover:bg-amber-700 border-amber-600 cursor-pointer">
                            Borrar Referencia
                        </button>
                    )}
                </div>
            </td>
        </tr>
    )
}
