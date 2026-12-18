'use client';

import { motion } from 'framer-motion';
import { useCounted } from '../use-counted';
import { STREAK_LABELS } from '../constants';
import type { RetroData } from '@/types/stats';
import { StreakFire } from '@/components/streak/streak-fire';

interface SlideStreakProps {
  data: RetroData;
  active: boolean;
}

export function SlideStreak({ data, active }: SlideStreakProps) {
  const streak = useCounted(data.streak, active, 900);
  const labels = STREAK_LABELS[data.streakTipo];

  return (
    <div className="flex flex-col items-center justify-center gap-6 px-8 text-center">
      <motion.p
        className="text-xs uppercase tracking-[0.35em] text-zinc-500"
        initial={{ opacity: 0 }}
        animate={active ? { opacity: 1 } : { opacity: 0 }}
        transition={{ delay: 0.1 }}
      >
        maior sequência
      </motion.p>

      <motion.div
        className="flex flex-col items-center gap-2"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={active ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.8 }}
        transition={{ delay: 0.2, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <StreakFire sequencia={data.streak} isActive={data.streak > 0} size={96} />
        {/* lining-nums: algarismos da mesma altura, para a proporção com a chama valer para todos */}
        <span className="font-cormorant text-[66px] font-light leading-none lining-nums text-orange-400">
          {streak}
        </span>
        <span className="text-lg text-zinc-400">
          {data.streak === 1 ? labels.singular : labels.plural}
        </span>
      </motion.div>

      <motion.p
        className="text-sm text-zinc-600"
        initial={{ opacity: 0 }}
        animate={active ? { opacity: 1 } : { opacity: 0 }}
        transition={{ delay: 0.5 }}
      >
        {labels.subtitle}
      </motion.p>

      <motion.p
        data-recorde-geral
        className="max-w-xs text-xs leading-relaxed text-zinc-500"
        initial={{ opacity: 0 }}
        animate={active ? { opacity: 1 } : { opacity: 0 }}
        transition={{ delay: 0.6 }}
      >
        {labels.recorde}
      </motion.p>
    </div>
  );
}
