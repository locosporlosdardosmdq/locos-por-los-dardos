'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AppLocale, DICTIONARY, LOCALE_OPTIONS, TranslationKey } from './i18n-dictionaries';

export { LOCALE_OPTIONS };
export type { AppLocale, TranslationKey };

const LOCALE_STORAGE_KEY = 'lpld_locale_v1';

interface I18nContextValue {
  locale: AppLocale;
  setLocale: (next: AppLocale) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'es',
  setLocale: () => {},
  t: (key) => DICTIONARY.es[key] || key,
});

function detectInitialLocale(): AppLocale {
  if (typeof window === 'undefined') return 'es';
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY) as AppLocale | null;
    if (saved === 'es' || saved === 'en' || saved === 'pt-BR') return saved;
    const nav = (window.navigator.language || '').toLowerCase();
    if (nav.startsWith('pt')) return 'pt-BR';
    if (nav.startsWith('en')) return 'en';
  } catch {}
  return 'es';
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<AppLocale>('es');

  useEffect(() => {
    const initial = detectInitialLocale();
    setLocaleState(initial);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = initial;
    }
  }, []);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {}
      document.documentElement.lang = next;
      window.dispatchEvent(new CustomEvent('lpld_locale_changed', { detail: next }));
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return DICTIONARY[locale]?.[key] ?? DICTIONARY.es[key] ?? key;
    },
    [locale]
  );

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
