'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { DropdownMenuPlacement, useFloatingDropdown } from './useFloatingDropdown';

export interface CalmSelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  badge?: string;
  dotColor?: string;
  disabled?: boolean;
}

interface SelectDropdownProps<T extends string = string> {
  label?: string;
  hint?: string;
  value: T;
  onChange: (value: T) => void;
  options: CalmSelectOption<T>[];
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  menuPlacement?: DropdownMenuPlacement;
  className?: string;
}

export function SelectDropdown<T extends string = string>({
  label,
  hint,
  value,
  onChange,
  options,
  placeholder = 'Seleccionar opción...',
  searchable,
  searchPlaceholder = 'Buscar...',
  disabled = false,
  size = 'md',
  menuPlacement = 'auto',
  className = '',
}: SelectDropdownProps<T>) {
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isSearchEnabled = searchable ?? options.length > 8;

  const {
    open,
    setOpen,
    toggleOpen,
    containerRef,
    triggerRef,
    menuRef,
    floatingStyle,
    maxListHeight,
  } = useFloatingDropdown({
    menuPlacement,
    disabled,
    onOpenChange: (next) => {
      if (!next) setQuery('');
    },
  });

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.toLowerCase();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.description && o.description.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (open && isSearchEnabled) {
      const id = setTimeout(() => searchInputRef.current?.focus(), 10);
      return () => clearTimeout(id);
    }
  }, [open, isSearchEnabled]);

  const sizeClasses = size === 'sm' ? 'h-9 px-3 text-xs' : 'h-10 px-3.5 text-sm';

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && (
        <label className="block text-xs font-medium text-slate-300 mb-1.5">
          {label}
        </label>
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full ${sizeClasses} rounded-lg bg-[#0f1422] border text-left flex items-center justify-between gap-2 transition-colors ${
          disabled
            ? 'border-slate-800/60 text-slate-500 cursor-not-allowed opacity-60'
            : open
            ? 'border-slate-500 text-white'
            : 'border-slate-800 hover:border-slate-700 text-slate-100'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selectedOption?.dotColor && (
            <span
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: selectedOption.dotColor }}
            />
          )}
          <span className={selectedOption ? 'truncate font-medium' : 'truncate text-slate-500'}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 flex-shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            data-calm-select-portal="true"
            role="listbox"
            style={floatingStyle}
            onClick={(e) => e.stopPropagation()}
            className="rounded-lg bg-[#111726] border border-slate-700/90 shadow-2xl overflow-hidden"
          >
            {isSearchEnabled && (
              <div className="p-2 border-b border-slate-800 flex items-center gap-2 bg-[#0c111d]">
                <Search className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="text-slate-500 hover:text-slate-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <div style={{ maxHeight: maxListHeight }} className="overflow-y-auto py-1">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-3 text-xs text-slate-500 text-center">
                  Sin coincidencias
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onClick={() => {
                        if (opt.disabled) return;
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left flex items-start justify-between gap-2 transition-colors ${
                        opt.disabled
                          ? 'opacity-40 cursor-not-allowed text-slate-500'
                          : isSelected
                          ? 'bg-slate-800/90 text-white'
                          : 'text-slate-200 hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {opt.dotColor && (
                            <span
                              className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ backgroundColor: opt.dotColor }}
                            />
                          )}
                          <span className="text-xs sm:text-sm font-medium truncate">
                            {opt.label}
                          </span>
                          {opt.badge && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.description && (
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            {opt.description}
                          </p>
                        )}
                      </div>
                      {isSelected && (
                        <Check className="w-4 h-4 text-[#00e676] flex-shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

interface MultiSelectCheckboxDropdownProps<T extends string = string> {
  label?: string;
  hint?: string;
  values: T[];
  onChange: (values: T[]) => void;
  options: CalmSelectOption<T>[];
  placeholder?: string;
  allSelectedLabel?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  showBulkActions?: boolean;
  maxSummaryItems?: number;
  disabled?: boolean;
  size?: 'sm' | 'md';
  menuPlacement?: DropdownMenuPlacement;
  className?: string;
}

export function MultiSelectCheckboxDropdown<T extends string = string>({
  label,
  hint,
  values,
  onChange,
  options,
  placeholder = 'Seleccionar opciones...',
  allSelectedLabel,
  searchable,
  searchPlaceholder = 'Filtrar opciones...',
  showBulkActions = true,
  maxSummaryItems = 2,
  disabled = false,
  size = 'md',
  menuPlacement = 'auto',
  className = '',
}: MultiSelectCheckboxDropdownProps<T>) {
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isSearchEnabled = searchable ?? options.length > 7;

  const {
    open,
    toggleOpen,
    containerRef,
    triggerRef,
    menuRef,
    floatingStyle,
    maxListHeight,
  } = useFloatingDropdown({
    menuPlacement,
    disabled,
    onOpenChange: (next) => {
      if (!next) setQuery('');
    },
  });

  const filteredOptions = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.toLowerCase();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.description && o.description.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (open && isSearchEnabled) {
      const id = setTimeout(() => searchInputRef.current?.focus(), 10);
      return () => clearTimeout(id);
    }
  }, [open, isSearchEnabled]);

  const toggleValue = (val: T) => {
    if (values.includes(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      onChange([...values, val]);
    }
  };

  const summaryText = useMemo(() => {
    if (values.length === 0) return placeholder;
    if (allSelectedLabel && values.length === options.length && options.length > 0) {
      return allSelectedLabel;
    }
    const selectedLabels = options
      .filter((o) => values.includes(o.value))
      .map((o) => o.label);
    if (selectedLabels.length <= maxSummaryItems) {
      return selectedLabels.join(', ');
    }
    return `${selectedLabels.length} seleccionados`;
  }, [values, options, placeholder, allSelectedLabel, maxSummaryItems]);

  const sizeClasses = size === 'sm' ? 'h-9 px-3 text-xs' : 'h-10 px-3.5 text-sm';

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && (
        <label className="block text-xs font-medium text-slate-300 mb-1.5">
          {label}
        </label>
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full ${sizeClasses} rounded-lg bg-[#0f1422] border text-left flex items-center justify-between gap-2 transition-colors ${
          disabled
            ? 'border-slate-800/60 text-slate-500 cursor-not-allowed opacity-60'
            : open
            ? 'border-slate-500 text-white'
            : 'border-slate-800 hover:border-slate-700 text-slate-100'
        }`}
      >
        <span
          className={`truncate ${
            values.length === 0 ? 'text-slate-500' : 'font-medium text-slate-100'
          }`}
        >
          {summaryText}
        </span>
        <span className="flex items-center gap-1.5 flex-shrink-0">
          {values.length > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-800 text-slate-300">
              {values.length}
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            data-calm-select-portal="true"
            role="listbox"
            aria-multiselectable="true"
            style={floatingStyle}
            onClick={(e) => e.stopPropagation()}
            className="rounded-lg bg-[#111726] border border-slate-700/90 shadow-2xl overflow-hidden"
          >
            {isSearchEnabled && (
              <div className="p-2 border-b border-slate-800 flex items-center gap-2 bg-[#0c111d]">
                <Search className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="text-slate-500 hover:text-slate-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {showBulkActions && options.length > 2 && (
              <div className="px-3 py-1.5 border-b border-slate-800/80 bg-[#0c111d]/60 flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    onChange(options.filter((o) => !o.disabled).map((o) => o.value))
                  }
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Marcar todos
                </button>
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Limpiar
                </button>
              </div>
            )}

            <div style={{ maxHeight: maxListHeight }} className="overflow-y-auto py-1">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-3 text-xs text-slate-500 text-center">
                  Sin coincidencias
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const checked = values.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={checked}
                      disabled={opt.disabled}
                      onClick={() => !opt.disabled && toggleValue(opt.value)}
                      className={`w-full px-3 py-2 text-left flex items-start gap-2.5 transition-colors ${
                        opt.disabled
                          ? 'opacity-40 cursor-not-allowed text-slate-500'
                          : checked
                          ? 'bg-slate-800/70 text-white'
                          : 'text-slate-200 hover:bg-slate-800/40'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border flex-shrink-0 transition-colors ${
                          checked
                            ? 'bg-[#00e676] border-[#00e676] text-[#07090e]'
                            : 'bg-[#0b0f19] border-slate-600'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-medium truncate">
                            {opt.label}
                          </span>
                          {opt.badge && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.description && (
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            {opt.description}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

interface CalmCheckboxRowProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}

/**
 * Fila sobria con casilla de verificación y revelación progresiva estilo N01:
 * cuando está desmarcada ocupa 1 sola línea limpia; al marcarse despliega sus controles hijos.
 */
export function CalmCheckboxRow({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  children,
}: CalmCheckboxRowProps) {
  return (
    <div className="border-b border-slate-800/80 last:border-b-0 py-2.5">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
        className={`w-full flex items-start gap-2.5 text-left select-none group ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        <span
          className={`pointer-events-none mt-0.5 w-4 h-4 rounded flex items-center justify-center border flex-shrink-0 transition-colors ${
            checked
              ? 'bg-[#00e676] border-[#00e676] text-[#07090e]'
              : 'bg-[#0f1422] border-slate-600 group-hover:border-slate-400'
          }`}
        >
          {checked && <Check className="w-3 h-3 stroke-[3]" />}
        </span>
        <span className="pointer-events-none min-w-0 flex-1">
          <span className="text-sm font-medium text-slate-100 block leading-tight">
            {label}
          </span>
          {description && (
            <span className="text-xs text-slate-400 block mt-0.5">
              {description}
            </span>
          )}
        </span>
      </button>

      {checked && children && (
        <div className="mt-3 ml-6 pl-3.5 border-l border-slate-800 space-y-3">
          {children}
        </div>
      )}
    </div>
  );
}
