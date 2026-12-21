'use client';

import React, { useState } from 'react';
import { Camera, ChevronDown } from 'lucide-react';
import { OnlineHardwareSettingsPanel } from '@/components/perfil/OnlineHardwareSettingsPanel';

/** Configuración / prueba de cámara antes de iniciar partida (colapsada por defecto). */
export const CameraSetupCollapsible: React.FC = () => {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#0f1422] border border-slate-800 hover:border-slate-700 text-sm text-slate-200"
      >
        <span className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-[#00e676]" />
          <span className="font-semibold">Cámara y micrófono — configurar / probar</span>
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <OnlineHardwareSettingsPanel />}
    </div>
  );
};
