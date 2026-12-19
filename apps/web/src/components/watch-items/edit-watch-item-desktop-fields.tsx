'use client';

import { useEffect, useRef, useState } from 'react';
import { Ban, CheckCircle2, ChevronDown, Clock, Minus, Play, Plus, Star, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WatchItemStatus } from '@/types/watch-item';

const INPUT =
  'w-full rounded-lg border border-[#3a3a3f] bg-[#1b1b1e] px-3 py-2 text-sm text-white outline-none transition-colors focus:border-[var(--primary)]';

export function DesktopLabel({
  children,
  required,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <p className="mb-1 text-sm font-semibold text-white">
      {children}
      {required && <span className="ml-0.5 text-[var(--primary)]">*</span>}
    </p>
  );
}

export function DesktopTextField({
  label,
  value,
  onChange,
  required,
  type = 'text',
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  type?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <DesktopLabel required={required}>{label}</DesktopLabel>
      <input
        type={type}
        inputMode={type === 'number' ? 'numeric' : undefined}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          INPUT,
          type === 'number' &&
            '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        )}
      />
    </div>
  );
}

const STATUS_OPTIONS: {
  value: WatchItemStatus;
  label: string;
  Icon: React.ElementType;
  color: string;
}[] = [
  { value: 'quero_assistir', label: 'Quero ver', Icon: Clock, color: '#a1a1aa' },
  { value: 'assistindo', label: 'Assistindo', Icon: Play, color: '#fbbf24' },
  { value: 'assistido', label: 'Assistido', Icon: CheckCircle2, color: '#34d399' },
  { value: 'abandonado', label: 'Abandonado', Icon: Ban, color: '#f87171' },
];

export function DesktopStatusSelect({
  value,
  onChange,
}: {
  value: WatchItemStatus;
  onChange: (status: WatchItemStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = STATUS_OPTIONS.find((o) => o.value === value) ?? STATUS_OPTIONS[0];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div ref={ref} className="relative w-full max-w-[318px]">
      <DesktopLabel>Status</DesktopLabel>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2.5 rounded-lg border border-[#3a3a3f] bg-[#1b1b1e] px-3 py-2 text-left text-sm text-white"
      >
        <span
          className="flex h-5 w-5 items-center justify-center rounded-full"
          style={{ background: current.color }}
        >
          <current.Icon size={12} className="text-black" />
        </span>
        <span className="flex-1">{current.label}</span>
        <ChevronDown size={16} className={cn('text-zinc-400 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-10 mt-1.5 overflow-hidden rounded-lg border border-[#3a3a3f] bg-[#1b1b1e] py-1 shadow-xl">
          {STATUS_OPTIONS.map(({ value: v, label, Icon, color }) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                onChange(v);
                setOpen(false);
              }}
              className={cn(
                'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm',
                v === value ? 'bg-white/5 text-white' : 'text-zinc-300 hover:bg-white/5',
              )}
            >
              <Icon size={15} style={{ color }} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function DesktopNoteStepper({
  label,
  value,
  onChange,
  withStar = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  withStar?: boolean;
}) {
  const num = value === '' ? null : Number(value);

  function step(delta: number) {
    const current = num ?? 5;
    const next = Math.min(10, Math.max(0, parseFloat((current + delta).toFixed(1))));
    onChange(String(next));
  }

  const display =
    num == null ? '—' : (Number.isInteger(num) ? String(num) : num.toFixed(1)).replace('.', ',');

  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-white">
        {label}
        {withStar && <Star size={12} fill="currentColor" className="text-[var(--primary)]" />}
      </p>
      <div className="inline-flex items-stretch overflow-hidden rounded-lg border border-[#3a3a3f] bg-[#1b1b1e]">
        <button
          type="button"
          aria-label={`Diminuir ${label}`}
          onClick={() => step(-0.5)}
          className="flex w-9 items-center justify-center text-zinc-300 hover:bg-white/5"
        >
          <Minus size={14} />
        </button>
        <span className="flex w-[72px] items-center justify-center border-x border-[#3a3a3f] py-1.5 text-sm font-bold tabular-nums text-[var(--primary)]">
          {display}
        </span>
        <button
          type="button"
          aria-label={`Aumentar ${label}`}
          onClick={() => step(0.5)}
          className="flex w-9 items-center justify-center text-zinc-300 hover:bg-white/5"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}

type Temporada = { id: string; numero: string; notaDele: string; notaDela: string; isNew: boolean };

export function DesktopSeasons({
  isSolo,
  temporadas,
  onAdd,
  onRemove,
  onChange,
}: {
  isSolo: boolean;
  temporadas: Temporada[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  onChange: (index: number, field: string, value: string) => void;
}) {
  return (
    <div>
      <h3 className="mb-2 text-xl font-semibold text-white">Temporadas</h3>
      <div className="space-y-2">
        {temporadas.map((t, index) => (
          <div
            key={`${t.id || 'new'}-${index}`}
            className="flex items-end gap-6 rounded-lg border border-[#2c2c30] bg-[#161618] px-3 py-2.5"
          >
            <span className="w-24 pb-2 text-sm font-medium text-zinc-300">Temporada {t.numero}</span>
            <DesktopNoteStepper
              label={isSolo ? 'Nota' : 'Dele'}
              value={t.notaDele}
              onChange={(v) => onChange(index, 'notaDele', v)}
              withStar={false}
            />
            {!isSolo && (
              <DesktopNoteStepper
                label="Dela"
                value={t.notaDela}
                onChange={(v) => onChange(index, 'notaDela', v)}
                withStar={false}
              />
            )}
            {t.isNew && (
              <button
                type="button"
                aria-label="Remover temporada"
                onClick={() => onRemove(index)}
                className="ml-auto mb-1.5 text-zinc-500 hover:text-white"
              >
                <X size={14} />
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={onAdd}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#3a3a3f] py-2.5 text-sm text-zinc-400 hover:text-white"
        >
          <Plus size={13} />
          Adicionar temporada
        </button>
      </div>
    </div>
  );
}
