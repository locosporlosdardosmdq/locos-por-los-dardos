'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, RotateCcw } from 'lucide-react';

interface DrillSummaryBannerProps {
  positive?: boolean;
  title: string;
  subtitle: string;
  repeatLabel: string;
  onRepeat: () => void;
}

export const DrillSummaryBanner: React.FC<DrillSummaryBannerProps> = ({
  positive = true,
  title,
  subtitle,
  repeatLabel,
  onRepeat,
}) => {
  return (
    <div className="bg-[#07090e] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        {positive ? (
          <CheckCircle2 className="w-5 h-5 text-[#00e676] mt-0.5 flex-shrink-0" />
        ) : (
          <AlertCircle className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />
        )}
        <div>
          <p className="text-sm font-bold text-white">{title}</p>
          <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRepeat}
        className="px-4 py-2 rounded-lg bg-[#00e676] text-[#07090e] text-xs font-bold hover:brightness-110 transition flex items-center gap-1.5 self-start sm:self-auto"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        {repeatLabel}
      </button>
    </div>
  );
};
