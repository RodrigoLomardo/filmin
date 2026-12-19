'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, X } from 'lucide-react';
import { FieldLabel } from './create-watch-item-controls';

type TemporadaDraft = { numero: string; notaDele: string; notaDela: string };

function NoteStepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const num = value === '' ? null : Number(value);

  function step(delta: number) {
    const current = num ?? 5;
    const next = Math.min(10, Math.max(0, parseFloat((current + delta).toFixed(1))));
    onChange(String(next));
  }

  return (
    <div className="flex items-center justify-between rounded-xl border border-[#2c2c30] bg-[#161618] px-3 py-2.5">
      <span className="text-sm text-zinc-400">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => step(-0.5)}
          aria-label={`Diminuir ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2a2a2e] text-zinc-300"
        >
          <Minus size={14} />
        </button>
        <span className="w-10 text-center text-sm font-semibold tabular-nums text-white">
          {num != null ? (Number.isInteger(num) ? num : num.toFixed(1)) : '—'}
        </span>
        <button
          type="button"
          onClick={() => step(0.5)}
          aria-label={`Aumentar ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2a2a2e] text-zinc-300"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}

export function CreateWatchItemNotes({
  isSolo,
  notaDele,
  notaDela,
  onNotaDele,
  onNotaDela,
}: {
  isSolo: boolean;
  notaDele: string;
  notaDela: string;
  onNotaDele: (v: string) => void;
  onNotaDela: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <FieldLabel>Notas</FieldLabel>
      <NoteStepper
        label={isSolo ? 'Minha nota' : 'Dele'}
        value={notaDele}
        onChange={onNotaDele}
      />
      {!isSolo && (
        <NoteStepper label="Dela" value={notaDela} onChange={onNotaDela} />
      )}
    </div>
  );
}

export function CreateWatchItemSeasons({
  isSolo,
  temporadas,
  onAdd,
  onRemove,
  onChange,
}: {
  isSolo: boolean;
  temporadas: TemporadaDraft[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  onChange: (index: number, field: string, value: string) => void;
}) {
  return (
    <div className="space-y-3">
      <FieldLabel>Temporadas</FieldLabel>
      <AnimatePresence>
        {temporadas.map((t, index) => (
          <motion.div
            key={`${t.numero}-${index}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-2 rounded-xl border border-[#2c2c30] bg-[#121214] p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-white">Temporada {t.numero}</span>
              <button
                type="button"
                onClick={() => onRemove(index)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/5 hover:text-white"
              >
                <X size={14} />
              </button>
            </div>
            <NoteStepper
              label={isSolo ? 'Nota' : 'Dele'}
              value={t.notaDele}
              onChange={(v) => onChange(index, 'notaDele', v)}
            />
            {!isSolo && (
              <NoteStepper
                label="Dela"
                value={t.notaDela}
                onChange={(v) => onChange(index, 'notaDela', v)}
              />
            )}
          </motion.div>
        ))}
      </AnimatePresence>
      <button
        type="button"
        onClick={onAdd}
        className="w-full rounded-xl border border-dashed border-[#2c2c30] py-3 text-sm text-zinc-400 hover:border-[var(--primary)]/40 hover:text-white"
      >
        + Adicionar temporada
      </button>
    </div>
  );
}
