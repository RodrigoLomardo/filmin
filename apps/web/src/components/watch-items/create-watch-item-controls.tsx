'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  Clapperboard,
  Heart,
  Play,
  Tv,
  User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GalleryType, WatchItemStatus, WatchItemTipo } from '@/types/watch-item';

export function FieldLabel({
  children,
  required,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <p className="mb-1.5 text-sm font-medium text-white">
      {children}
      {required && <span className="ml-0.5 text-[var(--primary)]">*</span>}
    </p>
  );
}

const TIPO_TABS: { value: WatchItemTipo; label: string; Icon: typeof Clapperboard }[] = [
  { value: 'filme', label: 'Filme', Icon: Clapperboard },
  { value: 'serie', label: 'Série', Icon: Tv },
  { value: 'livro', label: 'Livro', Icon: BookOpen },
];

export function CreateWatchItemTipoTabs({
  value,
  onChange,
}: {
  value: WatchItemTipo;
  onChange: (tipo: WatchItemTipo) => void;
}) {
  return (
    <div className="flex border-b border-white/10">
      {TIPO_TABS.map(({ value: tipo, label, Icon }) => {
        const active = value === tipo;
        return (
          <button
            key={tipo}
            type="button"
            onClick={() => onChange(tipo)}
            className={cn(
              'relative flex flex-1 items-center justify-center gap-2 py-3 text-sm font-medium transition-colors md:flex-none md:px-6',
              active ? 'text-[var(--primary)]' : 'text-zinc-500 hover:text-zinc-300',
            )}
          >
            <Icon size={16} />
            {label}
            {active && (
              <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-[var(--primary)] md:inset-x-4" />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function CreateWatchItemGalleryToggle({
  value,
  onChange,
}: {
  value: GalleryType;
  onChange: (gallery: GalleryType) => void;
}) {
  return (
    <div>
      <FieldLabel>Adicionar em</FieldLabel>
      <div className="flex rounded-xl border border-[#2c2c30] bg-[#121214] p-1">
        {(
          [
            { value: 'duo' as const, label: 'Compartilhado', Icon: Heart },
            { value: 'solo' as const, label: 'Meu', Icon: User },
          ] as const
        ).map(({ value: gallery, label, Icon }) => {
          const active = value === gallery;
          return (
            <button
              key={gallery}
              type="button"
              onClick={() => onChange(gallery)}
              className={cn(
                'flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-colors',
                active ? 'bg-[#2a2a2e] text-white' : 'text-zinc-500 hover:text-zinc-300',
              )}
            >
              <Icon
                size={15}
                className={cn(active && gallery === 'duo' && 'fill-[var(--primary)]/20 text-[var(--primary)]')}
              />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const STATUS_OPTIONS: {
  value: WatchItemStatus;
  filme: string;
  livro: string;
  Icon: typeof Bookmark;
}[] = [
  { value: 'quero_assistir', filme: 'Quero assistir', livro: 'Quero ler', Icon: Bookmark },
  { value: 'assistindo', filme: 'Assistindo', livro: 'Lendo', Icon: Play },
  { value: 'assistido', filme: 'Assistido', livro: 'Lido', Icon: Check },
  { value: 'abandonado', filme: 'Abandonado', livro: 'Abandonado', Icon: Ban },
];

export function statusLabel(status: WatchItemStatus, tipo: WatchItemTipo) {
  const option = STATUS_OPTIONS.find((item) => item.value === status);
  if (!option) return status;
  return tipo === 'livro' ? option.livro : option.filme;
}

export function CreateWatchItemStatusSelect({
  value,
  tipo,
  onChange,
}: {
  value: WatchItemStatus;
  tipo: WatchItemTipo;
  onChange: (status: WatchItemStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = STATUS_OPTIONS.find((item) => item.value === value) ?? STATUS_OPTIONS[0];
  const Icon = current.Icon;

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <FieldLabel>Status</FieldLabel>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 rounded-xl border border-[#2c2c30] bg-[#161618] px-3.5 py-3 text-left text-sm text-white"
      >
        <Icon size={16} className="text-zinc-400" />
        <span className="flex-1">{statusLabel(value, tipo)}</span>
        <ChevronDown size={16} className={cn('text-zinc-500 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-2 overflow-hidden rounded-xl border border-[#2c2c30] bg-[#161618] py-1 shadow-xl">
          {STATUS_OPTIONS.map((option) => {
            const OptionIcon = option.Icon;
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm',
                  active ? 'bg-white/5 text-white' : 'text-zinc-300 hover:bg-white/5',
                )}
              >
                <OptionIcon size={15} className="text-zinc-400" />
                {tipo === 'livro' ? option.livro : option.filme}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CreateWatchItemYearField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="md:w-[92px] md:shrink-0">
      <FieldLabel>Ano</FieldLabel>
      <input
        type="number"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none rounded-xl border border-[#2c2c30] bg-[#161618] px-3.5 py-3 text-sm text-white outline-none focus:border-[var(--primary)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
    </div>
  );
}
