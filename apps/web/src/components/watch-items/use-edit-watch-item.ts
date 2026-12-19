'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtualizarStreak } from '@/lib/hooks/use-streak';
import { useAchievementCheck } from '@/lib/achievement-context';
import { getGeneros } from '@/lib/api/generos';
import { updateWatchItem } from '@/lib/api/watch-items';
import { createTemporada, updateTemporada } from '@/lib/api/temporadas';
import { useGroupTipo } from '@/lib/hooks/use-group-tipo';
import type { GalleryType, WatchItem, WatchItemStatus } from '@/types/watch-item';

type Params = {
  item: WatchItem;
  gallery?: GalleryType;
  onSuccess: () => void;
  onPendingChange?: (isPending: boolean) => void;
};

/** Estado e regras de salvar do formulário de edição (usado no mobile e no desktop). */
export function useEditWatchItem({ item, gallery, onSuccess, onPendingChange }: Params) {
  const queryClient = useQueryClient();
  const atualizarStreak = useAtualizarStreak();
  const groupTipo = useGroupTipo();
  const triggerAchievementCheck = useAchievementCheck();
  // Solo quando gallery é 'solo' OU usuário não é duo
  const isSolo = gallery === 'solo' || groupTipo !== 'duo';

  const [titulo, setTitulo] = useState(item.titulo);
  const [tituloOriginal, setTituloOriginal] = useState(item.tituloOriginal ?? '');
  const [anoLancamento, setAnoLancamento] = useState(
    item.anoLancamento != null ? String(item.anoLancamento) : '',
  );
  const [status, setStatus] = useState<WatchItemStatus>(item.status);
  const [notaDele, setNotaDele] = useState(String(item.notaDele ?? ''));
  const [notaDela, setNotaDela] = useState(String(item.notaDela ?? ''));
  const [generosIds, setGenerosIds] = useState<string[]>(item.generos.map((g) => g.id));
  const [errorMessage, setErrorMessage] = useState('');
  const [genreAlert, setGenreAlert] = useState(false);

  const [temporadas, setTemporadas] = useState(
    [...item.temporadas]
      .sort((a, b) => a.numero - b.numero)
      .map((t) => ({
        id: t.id,
        numero: String(t.numero),
        notaDele: String(t.notaDele ?? ''),
        notaDela: String(t.notaDela ?? ''),
        isNew: false,
      })),
  );

  const { data: generos = [] } = useQuery({
    queryKey: ['generos'],
    queryFn: getGeneros,
  });

  const isSerie = item.tipo === 'serie';
  const shouldShowNotas = useMemo(
    () => !isSerie && status === 'assistido',
    [isSerie, status],
  );

  const mutation = useMutation({
    mutationFn: async () => {
      await updateWatchItem(item.id, {
        titulo,
        tituloOriginal: tituloOriginal || undefined,
        anoLancamento: anoLancamento ? Number(anoLancamento) : undefined,
        status,
        notaDele: shouldShowNotas && notaDele ? Number(notaDele) : undefined,
        notaDela: shouldShowNotas && notaDela ? Number(notaDela) : undefined,
        dataAssistida: item.dataAssistida || undefined,
        observacoes: item.observacoes || undefined,
        posterUrl: item.posterUrl || undefined,
        generosIds,
      });

      if (isSerie) {
        for (const t of temporadas) {
          if (!t.notaDele) continue;
          if (!isSolo && !t.notaDela) continue;
          if (t.isNew) {
            await createTemporada({
              watchItemId: item.id,
              numero: Number(t.numero),
              notaDele: Number(t.notaDele),
              notaDela: !isSolo ? Number(t.notaDela) : undefined,
            });
          } else {
            await updateTemporada(t.id, {
              notaDele: Number(t.notaDele),
              notaDela: !isSolo ? Number(t.notaDela) : undefined,
            });
          }
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['watch-items'] });
      void atualizarStreak();
      void triggerAchievementCheck();
      onSuccess();
    },
    onError: (error: Error) => {
      setErrorMessage(error.message);
    },
  });

  useEffect(() => {
    onPendingChange?.(mutation.isPending);
  }, [mutation.isPending, onPendingChange]);

  function toggleGenero(id: string) {
    setGenerosIds((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id],
    );
  }

  function removeTemporada(index: number) {
    setTemporadas((prev) => prev.filter((_, i) => i !== index));
  }

  function addTemporada() {
    setTemporadas((prev) => [
      ...prev,
      { id: '', numero: String(prev.length + 1), notaDele: '', notaDela: '', isNew: true },
    ]);
  }

  function updateTemporadaField(index: number, field: string, value: string) {
    setTemporadas((prev) =>
      prev.map((t, i) => (i === index ? { ...t, [field]: value } : t)),
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage('');

    if (generosIds.length === 0) {
      setGenreAlert(true);
      setTimeout(() => setGenreAlert(false), 2800);
      const alvo =
        document.getElementById('edit-generos-section') ??
        document.getElementById('generos-section');
      alvo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    mutation.mutate();
  }

  return {
    isSolo,
    isSerie,
    shouldShowNotas,
    isPending: mutation.isPending,
    titulo,
    setTitulo,
    tituloOriginal,
    setTituloOriginal,
    anoLancamento,
    setAnoLancamento,
    status,
    setStatus,
    notaDele,
    setNotaDele,
    notaDela,
    setNotaDela,
    generos,
    generosIds,
    toggleGenero,
    errorMessage,
    genreAlert,
    temporadas,
    addTemporada,
    removeTemporada,
    updateTemporadaField,
    handleSubmit,
  };
}
