'use client';

import React from 'react';
import { CalmCheckboxRow } from '@/components/ui/CalmSelect';
import { Plus, X } from 'lucide-react';

interface TournamentGuestBatchFieldProps {
  enabled: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  draftName: string;
  onDraftNameChange: (value: string) => void;
  queuedGuestNames: string[];
  onAddDraftToQueue: () => void;
  onRemoveQueuedGuest: (name: string) => void;
}

export function TournamentGuestBatchField({
  enabled,
  onToggleEnabled,
  draftName,
  onDraftNameChange,
  queuedGuestNames,
  onAddDraftToQueue,
  onRemoveQueuedGuest,
}: TournamentGuestBatchFieldProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && draftName.trim()) {
      e.preventDefault();
      onAddDraftToQueue();
    }
  };

  return (
    <CalmCheckboxRow
      checked={enabled}
      onChange={onToggleEnabled}
      label="Incluir jugador invitado (nombre personalizado)"
      description="Participa solo en este torneo sin crear ficha en el padrón ni guardar estadísticas."
    >
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={draftName}
            onChange={(e) => onDraftNameChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Nombre o apodo del invitado (ej: Juan Pérez)"
            className="flex-1 h-9 rounded-lg bg-[#0f1422] border border-slate-700 focus:border-slate-500 px-3 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={!draftName.trim()}
            onClick={onAddDraftToQueue}
            className="h-9 px-3 rounded-lg bg-[#0f1422] hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors flex-shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[#00e676]" />
            <span>Sumar a la lista</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 leading-snug">
          Puedes escribir un nombre y confirmar directo, o sumar varios invitados con Enter / &ldquo;Sumar a la lista&rdquo;.
        </p>

        {queuedGuestNames.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {queuedGuestNames.map((guestName) => (
              <span
                key={guestName}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0f1422] border border-slate-700/90 text-xs text-slate-200"
              >
                <span className="truncate max-w-[180px] font-medium">{guestName}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                  Invitado
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveQueuedGuest(guestName)}
                  className="text-slate-400 hover:text-white transition-colors"
                  aria-label={`Quitar invitado ${guestName}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </CalmCheckboxRow>
  );
}
