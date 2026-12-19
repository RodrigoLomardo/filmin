export type StreakTipo = 'daily' | 'weekend' | 'monthly';

export interface Streak {
  /** Nulo enquanto a pessoa ainda não tem linha de sequência salva. */
  id: string | null;
  groupId: string;
  tipo: StreakTipo;
  sequenciaAtual: number;
  maiorSequencia: number;
  ultimoRegistroEm: string | null;
  /** Sequência vigente: aceso no período atual; apagado caso contrário. */
  periodoAtualValido: boolean;
  /** Instante (ISO) em que o estado muda sozinho; nulo quando vencida ou sem histórico. */
  proximaMudancaEm: string | null;
  criadoEm: string | null;
  atualizadoEm: string | null;
}

export interface SetStreakTipoPayload {
  tipo: StreakTipo;
}
