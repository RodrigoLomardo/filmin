import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { getStreak, setStreakTipo } from '@/lib/api/streak';
import type { StreakTipo } from '@/types/streak';

// setTimeout aceita no máximo ~24,8 dias (2^31 - 1 ms); períodos mais longos são agendados em etapas.
const MAX_ETAPA_MS = 2_000_000_000;

// Último `proximaMudancaEm` já relido, por cache de consultas: sobrevive a remontar a tela (navegar e voltar).
const ultimaReleitura = new WeakMap<QueryClient, string>();

/**
 * Sequência do foguinho. A tela não calcula calendário: a API informa `proximaMudancaEm`
 * (instante absoluto, meia-noite de São Paulo) e aqui só se agenda uma releitura nesse instante.
 * - sem polling: uma leitura por evento (virada, volta à aba, atividade);
 * - `proximaMudancaEm` nulo: nada é agendado;
 * - cada valor de `proximaMudancaEm` dispara no máximo uma releitura (evita laço com relógio errado).
 */
export function useStreak() {
  const query = useQuery({
    queryKey: ['streak'],
    queryFn: getStreak,
    staleTime: 1000 * 30,
    // a volta à aba é tratada abaixo, só quando o instante de mudança já passou
    refetchOnWindowFocus: false,
  });
  const [, redesenhar] = useState(0);
  const queryClient = useQueryClient();
  const { refetch } = query;
  const proximaMudancaEm = query.data?.proximaMudancaEm ?? null;

  useEffect(() => {
    if (!proximaMudancaEm) return;
    const alvo = new Date(proximaMudancaEm).getTime();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const conferir = () => {
      clearTimeout(timer);
      const falta = alvo - Date.now();
      if (falta > 0) {
        timer = setTimeout(conferir, Math.min(falta, MAX_ETAPA_MS));
        return;
      }
      redesenhar((n) => n + 1); // a chama apaga já no instante da virada
      if (ultimaReleitura.get(queryClient) !== proximaMudancaEm) {
        ultimaReleitura.set(queryClient, proximaMudancaEm);
        void refetch();
      }
    };
    const aoVoltarParaATela = () => {
      if (document.visibilityState === 'visible') conferir();
    };

    conferir();
    document.addEventListener('visibilitychange', aoVoltarParaATela);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', aoVoltarParaATela);
    };
  }, [proximaMudancaEm, refetch, queryClient]);

  return query;
}

/** Ponto único para depois de uma atividade válida (criar, avaliar, editar item ou temporada). */
export function useAtualizarStreak() {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.invalidateQueries({ queryKey: ['streak'] }), [queryClient]);
}

export function useSetStreakTipo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (tipo: StreakTipo) => setStreakTipo({ tipo }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['streak'] });
    },
  });
}
