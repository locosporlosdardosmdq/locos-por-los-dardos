'use client';

import React from 'react';
import { Target } from 'lucide-react';

export const MembershipTransparencySection: React.FC = () => {
  return (
    <section className="bg-[#0f1422] border border-slate-800 rounded-2xl p-6 space-y-4">
      <div className="flex items-center gap-2">
        <Target className="w-4 h-4 text-[#00e676]" />
        <h3 className="text-sm font-black uppercase tracking-wider text-white">
          Política Pro-Torneos de Club (Qué es Siempre Libre vs. Licencia Activa)
        </h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl bg-[#07090e] border border-slate-800 space-y-2.5">
          <span className="font-bold text-white block">
            Siempre Libre en Sedes, Bares y Torneos Presenciales ($0)
          </span>
          <ul className="space-y-1.5 text-slate-400">
            <li>• Carga y juego en dianas QR fijas del club (`/torneos/[id]/diana/[numero]`)</li>
            <li>• Participación presencial en llaves, zonas, Mesa de Control y Vista TV 32&quot;</li>
            <li>• Anotador táctil local 501 / 301 / Cricket offline entre jugadores en el salón</li>
            <li>• Consulta pública de Rankings, Cuadros en vivo, Modo Espectador y Reglamento</li>
          </ul>
        </div>

        <div className="p-4 rounded-xl bg-[#07090e] border border-slate-800 space-y-2.5">
          <span className="font-bold text-[#00e676] block">
            Incluido en Licencia Activa (Fundadores, Prueba 14d o Suscripción)
          </span>
          <ul className="space-y-1.5 text-slate-300">
            <li>• Perfil oficial sincronizado en nube con Carta Coleccionable, Insignias y Récords</li>
            <li>• Centro de Entrenamiento Diario (`Bob&apos;s 27`, `Checkout 121`, `Vuelta al Reloj`)</li>
            <li>• Bot Adaptativo realista de 10 niveles (`20 a 105 AVG`) y racha diaria</li>
            <li>• Salas Online 1v1 con Webcam / Cámara Móvil QR y creación/inscripción online</li>
          </ul>
        </div>
      </div>
    </section>
  );
};
