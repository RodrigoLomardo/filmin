import type { Streak } from '@/types/streak';

/**
 * O fogo está aceso quando a API diz que o período atual foi cumprido
 * (`periodoAtualValido`) e o instante `proximaMudancaEm` ainda não chegou.
 * O calendário (fuso de São Paulo) é calculado só na API.
 */
export function isFireActive(streak: Streak, agora: number = Date.now()): boolean {
  if (!streak.periodoAtualValido) return false;
  if (!streak.proximaMudancaEm) return true;
  return agora < new Date(streak.proximaMudancaEm).getTime();
}
