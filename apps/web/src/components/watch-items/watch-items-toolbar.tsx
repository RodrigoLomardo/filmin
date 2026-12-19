'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDownUp, ChevronDown, LayoutGrid, List } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SORT_OPTIONS, type AcervoSort } from './acervo-sort';
import type { AcervoView } from './use-acervo-view';

/** Fecha o menu ao clicar fora */
function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [onOutside]);
  return ref;
}

export function SortMenu({
  value,
  onChange,
}: {
  value: AcervoSort;
  onChange: (sort: AcervoSort) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const current = SORT_OPTIONS.find((o) => o.value === value) ?? SORT_OPTIONS[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Ordenar"
        className="flex items-center gap-1.5 text-sm font-medium text-white transition-colors hover:text-zinc-300"
      >
        <ArrowDownUp size={20} className="md:hidden" />
        <span className="hidden md:inline">{current.label}</span>
        <ChevronDown size={15} className="hidden md:block" />
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-xl border border-[#2c2c30] bg-[#161618] py-1 shadow-xl">
          {SORT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={cn(
                'block w-full px-3.5 py-2 text-left text-sm',
                option.value === value
                  ? 'bg-white/5 text-[var(--primary)]'
                  : 'text-zinc-300 hover:bg-white/5',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ViewToggle({
  value,
  onChange,
}: {
  value: AcervoView;
  onChange: (view: AcervoView) => void;
}) {
  const options = [
    { value: 'cards' as const, label: 'Ver em cards', Icon: LayoutGrid },
    { value: 'list' as const, label: 'Ver em lista', Icon: List },
  ];

  return (
    <div className="flex items-center gap-3.5">
      {options.map(({ value: view, label, Icon }) => (
        <button
          key={view}
          type="button"
          aria-label={label}
          aria-pressed={value === view}
          onClick={() => onChange(view)}
          className={cn(
            'transition-colors',
            value === view ? 'text-[var(--primary)]' : 'text-zinc-400 hover:text-white',
          )}
        >
          <Icon size={20} />
        </button>
      ))}
    </div>
  );
}
