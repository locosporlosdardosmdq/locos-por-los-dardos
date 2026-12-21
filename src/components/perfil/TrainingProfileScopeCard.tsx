'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrainingMotivationalMetrics,
  buildMotivationalMetrics,
  loadTrainingState,
  syncTrainingStateToActiveProfile,
} from '@/lib/training-storage';
import { TrainingProgressPanel } from '@/components/entrenamiento/TrainingProgressPanel';
import { ArrowRight, Target } from 'lucide-react';

export const TrainingProfileScopeCard: React.FC = () => {
  const [metrics, setMetrics] = useState<TrainingMotivationalMetrics>(() =>
    buildMotivationalMetrics()
  );

  useEffect(() => {
    const refresh = () => setMetrics(buildMotivationalMetrics(loadTrainingState()));
    refresh();
    syncTrainingStateToActiveProfile();
    window.addEventListener('lpld_training_updated', refresh);
    return () => window.removeEventListener('lpld_training_updated', refresh);
  }, []);

  return (
    <div className="space-y-4">
      <div className="bg-[#0f1422] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-[#07090e] border border-slate-800 text-[#00e676]">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Entrenamiento Diario (Bob&apos;s 27 • Checkout 121 • Vuelta al Reloj)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Resumen sincronizado de tus rutinas individuales de precisión. No modifica tu AVG 501 ni tus puntos competitivos.
            </p>
          </div>
        </div>

        <Link
          href="/entrenamiento"
          className="px-4 py-2 rounded-lg bg-[#00e676] text-[#07090e] text-xs font-bold hover:brightness-110 transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <span>Abrir Entrenamiento</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <TrainingProgressPanel metrics={metrics} />
    </div>
  );
};
