'use client';

import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useAtualizarStreak } from '@/lib/hooks/use-streak';
import { useAchievementCheck } from '@/lib/achievement-context';
import { getGeneros } from '@/lib/api/generos';
import { createWatchItem } from '@/lib/api/watch-items';
import { createTemporada } from '@/lib/api/temporadas';
import { getTmdbById } from '@/lib/api/tmdb';
import { GalleryType, WatchItemStatus, WatchItemTipo } from '@/types/watch-item';
import { useGroup } from '@/lib/hooks/use-group';
import type { TmdbResult } from '@/types/tmdb';
import type { BookResult } from '@/types/book';
import { CreateWatchItemView } from './create-watch-item-view';

export function CreateWatchItemForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const atualizarStreak = useAtualizarStreak();
  const triggerAchievementCheck = useAchievementCheck();
  const { isDuo, hasSoloGallery } = useGroup();
  const [gallery, setGallery] = useState<GalleryType>('duo');
  // Solo quando usuário não é duo OU escolheu a galeria solo
  const isSolo = !isDuo || gallery === 'solo';

  const [titulo, setTitulo] = useState('');
  const [tituloOriginal, setTituloOriginal] = useState('');
  const [anoLancamento, setAnoLancamento] = useState('');
  const [tipo, setTipo] = useState<WatchItemTipo>('filme');
  const [status, setStatus] = useState<WatchItemStatus>('quero_assistir');
  const [notaDele, setNotaDele] = useState('');
  const [notaDela, setNotaDela] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [generosIds, setGenerosIds] = useState<string[]>([]);
  const [temporadas, setTemporadas] = useState<
    { numero: string; notaDele: string; notaDela: string }[]
  >([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [genreAlert, setGenreAlert] = useState(false);

  const { data: generos = [] } = useQuery({
    queryKey: ['generos'],
    queryFn: getGeneros,
  });

  const mutation = useMutation({
    mutationFn: async (payload: Parameters<typeof createWatchItem>[0]) => {
      const createdItem = await createWatchItem(payload);

      if (createdItem.tipo === 'serie') {
        for (const t of temporadas) {
          if (!t.notaDele) continue;
          if (!isSolo && !t.notaDela) continue;
          await createTemporada({
            watchItemId: createdItem.id,
            numero: Number(t.numero),
            notaDele: Number(t.notaDele),
            notaDela: !isSolo ? Number(t.notaDela) : undefined,
          });
        }
      }

      return createdItem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['watch-items'] });
      void atualizarStreak();
      setErrorMessage('');
      void triggerAchievementCheck();
      router.push('/');
    },
    onError: (error: Error) => {
      setErrorMessage(error.message);
    },
  });

  function addTemporada() {
    setTemporadas((prev) => [
      ...prev,
      { numero: String(prev.length + 1), notaDele: '', notaDela: '' },
    ]);
  }

  function removeTemporada(index: number) {
    setTemporadas((prev) => prev.filter((_, i) => i !== index));
  }

  function updateTemporadaField(index: number, field: string, value: string) {
    setTemporadas((prev) =>
      prev.map((t, i) => (i === index ? { ...t, [field]: value } : t)),
    );
  }

  const shouldShowNotas = useMemo(
    () => (tipo === 'filme' || tipo === 'livro') && status === 'assistido',
    [tipo, status],
  );

  function autoFillGeneros(generosNomes: string[]) {
    if (!generosNomes.length || !generos.length) return;
    const matched = generosNomes
      .map((nome) => generos.find((g) => g.nome.toLowerCase() === nome.toLowerCase()))
      .filter((g): g is typeof generos[number] => g !== undefined)
      .map((g) => g.id);
    if (matched.length) setGenerosIds(matched);
  }

  async function fillFromTmdb(result: TmdbResult) {
    setTitulo(result.titulo);
    setTituloOriginal(result.tituloOriginal);
    if (result.anoLancamento) setAnoLancamento(String(result.anoLancamento));
    if (result.posterUrl) setPosterUrl(result.posterUrl);
    autoFillGeneros(result.generosNomes);

    if (result.tipo === 'serie') {
      try {
        const detail = await getTmdbById(result.tmdbId, 'serie');
        const count = detail.totalTemporadas ?? 1;
        setTemporadas(
          Array.from({ length: count }, (_, i) => ({
            numero: String(i + 1),
            notaDele: '',
            notaDela: '',
          })),
        );
      } catch {
        // Sem detalhes — deixa temporadas em branco
      }
    }
  }

  function fillFromBook(result: BookResult) {
    setTitulo(result.titulo);
    setTituloOriginal('');
    if (result.anoPublicacao) setAnoLancamento(String(result.anoPublicacao));
    if (result.imagemUrl) setPosterUrl(result.imagemUrl);
    autoFillGeneros(result.generosNomes);
  }

  function toggleGenero(id: string) {
    setGenerosIds((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id],
    );
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage('');

    if (generosIds.length === 0) {
      setGenreAlert(true);
      setTimeout(() => setGenreAlert(false), 2800);
      document.getElementById('generos-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    mutation.mutate({
      titulo,
      tituloOriginal: tituloOriginal || undefined,
      anoLancamento: anoLancamento ? Number(anoLancamento) : undefined,
      tipo,
      status,
      notaDele: shouldShowNotas && notaDele ? Number(notaDele) : undefined,
      notaDela: shouldShowNotas && !isSolo && notaDela ? Number(notaDela) : undefined,
      posterUrl: posterUrl || undefined,
      generosIds,
      gallery: isSolo ? 'solo' : 'duo',
    });
  }

  return (
    <CreateWatchItemView
      hasSoloGallery={hasSoloGallery}
      isSolo={isSolo}
      gallery={gallery}
      tipo={tipo}
      status={status}
      titulo={titulo}
      anoLancamento={anoLancamento}
      posterUrl={posterUrl}
      generos={generos}
      generosIds={generosIds}
      genreAlert={genreAlert}
      shouldShowNotas={shouldShowNotas}
      notaDele={notaDele}
      notaDela={notaDela}
      temporadas={temporadas}
      errorMessage={errorMessage}
      isPending={mutation.isPending}
      onBack={() => router.push('/')}
      onSubmit={handleSubmit}
      onGallery={setGallery}
      onTipo={setTipo}
      onStatus={setStatus}
      onTitulo={setTitulo}
      onAno={setAnoLancamento}
      onPoster={setPosterUrl}
      onToggleGenero={toggleGenero}
      onNotaDele={setNotaDele}
      onNotaDela={setNotaDela}
      onSelectTmdb={fillFromTmdb}
      onSelectBook={fillFromBook}
      onAddTemporada={addTemporada}
      onRemoveTemporada={removeTemporada}
      onTemporadaField={updateTemporadaField}
    />
  );
}
