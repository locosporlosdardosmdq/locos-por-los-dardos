'use client';

import React from 'react';
import { SelectDropdown } from '@/components/ui/CalmSelect';
import { AppLocale, LOCALE_OPTIONS, useI18n } from '@/lib/i18n';
import { Globe } from 'lucide-react';

interface LanguageSwitcherProps {
  isCollapsed?: boolean;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  isCollapsed = false,
}) => {
  const { locale, setLocale, t } = useI18n();

  if (isCollapsed) {
    const currentIdx = LOCALE_OPTIONS.findIndex((o) => o.value === locale);
    const currentShort = LOCALE_OPTIONS[currentIdx]?.short || 'ES';
    const nextOption = LOCALE_OPTIONS[(currentIdx + 1) % LOCALE_OPTIONS.length];

    return (
      <div className="px-2 pb-2 flex justify-center">
        <button
          type="button"
          onClick={() => setLocale(nextOption.value)}
          title={`${t('nav.language')}: ${currentShort} → ${nextOption.short}`}
          className="w-11 py-1.5 rounded-lg bg-[#0f1422] hover:bg-[#161e31] border border-slate-800 text-[10px] font-bold text-slate-300 flex flex-col items-center justify-center gap-0.5 transition"
        >
          <Globe className="w-3.5 h-3.5 text-[#00e676]" />
          <span>{currentShort}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="px-3 pb-2">
      <SelectDropdown
        value={locale}
        onChange={(val) => setLocale(val as AppLocale)}
        options={LOCALE_OPTIONS.map((o) => ({
          value: o.value,
          label: `🌐 ${o.label}`,
        }))}
        searchable={false}
        size="sm"
        menuPlacement="top"
      />
    </div>
  );
};
