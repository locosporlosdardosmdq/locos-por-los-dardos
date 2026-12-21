'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export type DropdownMenuPlacement = 'bottom' | 'top' | 'auto';

interface UseFloatingDropdownOptions {
  menuPlacement?: DropdownMenuPlacement;
  disabled?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
}

interface FloatingDropdownLayout {
  style: React.CSSProperties;
  maxListHeight: number;
}

export function useFloatingDropdown({
  menuPlacement = 'auto',
  disabled = false,
  onOpenChange,
}: UseFloatingDropdownOptions) {
  const [open, setOpenState] = useState(false);
  const [layout, setLayout] = useState<FloatingDropdownLayout>({
    style: { position: 'fixed', top: 0, left: 0, width: 220, zIndex: 9999 },
    maxListHeight: 256,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const setOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setOpenState((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        if (resolved !== prev) {
          onOpenChange?.(resolved);
        }
        return resolved;
      });
    },
    [onOpenChange]
  );

  const computeLayout = useCallback((): FloatingDropdownLayout | null => {
    if (typeof window === 'undefined' || !triggerRef.current) return null;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward =
      menuPlacement === 'top' ||
      (menuPlacement === 'auto' && spaceBelow < 240 && spaceAbove > spaceBelow);

    const availableVertical = Math.max(140, openUpward ? spaceAbove : spaceBelow);
    const width = Math.min(Math.max(rect.width, 180), Math.max(180, viewportW - 16));
    const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportW - width - 8));

    const style: React.CSSProperties = openUpward
      ? {
          position: 'fixed',
          left,
          width,
          bottom: Math.max(8, viewportH - rect.top + 6),
          zIndex: 9999,
        }
      : {
          position: 'fixed',
          left,
          width,
          top: Math.max(8, rect.bottom + 6),
          zIndex: 9999,
        };

    return {
      style,
      maxListHeight: Math.max(112, Math.min(256, availableVertical - 52)),
    };
  }, [menuPlacement]);

  const toggleOpen = useCallback(() => {
    if (disabled) return;
    setOpenState((prev) => {
      const next = !prev;
      if (next) {
        const measured = computeLayout();
        if (measured) setLayout(measured);
      }
      onOpenChange?.(next);
      return next;
    });
  }, [computeLayout, disabled, onOpenChange]);

  useLayoutEffect(() => {
    if (!open) return;
    const measured = computeLayout();
    if (measured) setLayout(measured);
  }, [open, computeLayout]);

  useEffect(() => {
    if (!open) return;

    const handleReposition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setOpen(false);
        return;
      }
      const measured = computeLayout();
      if (measured) setLayout(measured);
    };

    const handleScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      handleReposition();
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleScroll, true);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, computeLayout, setOpen]);

  return {
    open,
    setOpen,
    toggleOpen,
    containerRef,
    triggerRef,
    menuRef,
    floatingStyle: layout.style,
    maxListHeight: layout.maxListHeight,
  };
}
