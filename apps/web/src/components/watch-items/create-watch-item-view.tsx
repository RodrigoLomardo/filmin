'use client';

import { FormEvent } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { TmdbTitleInput } from '@/components/tmdb/tmdb-title-input';
import { BooksTitleInput } from '@/components/books/books-title-input';
import type { BookResult } from '@/types/book';
import type { Genero } from '@/types/genero';
import type { TmdbResult } from '@/types/tmdb';
import type { GalleryType, WatchItemStatus, WatchItemTipo } from '@/types/watch-item';
import { CreateWatchItemPoster } from './create-watch-item-poster';
import {
  CreateWatchItemGalleryToggle,
  CreateWatchItemStatusSelect,
  CreateWatchItemTipoTabs,
  CreateWatchItemYearField,
} from './create-watch-item-controls';
import { CreateWatchItemGeneros } from './create-watch-item-generos';
import { CreateWatchItemNotes, CreateWatchItemSeasons } from './create-watch-item-extras';

type TemporadaDraft = { numero: string; notaDele: string; notaDela: string };

export type CreateWatchItemViewProps = {
  hasSoloGallery: boolean;
  isSolo: boolean;
  gallery: GalleryType;
  tipo: WatchItemTipo;
  status: WatchItemStatus;
  titulo: string;
  anoLancamento: string;
  posterUrl: string;
  generos: Genero[];
  generosIds: string[];
  genreAlert: boolean;
  shouldShowNotas: boolean;
  notaDele: string;
  notaDela: string;
  temporadas: TemporadaDraft[];
  errorMessage: string;
  isPending: boolean;
  onBack: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onGallery: (gallery: GalleryType) => void;
  onTipo: (tipo: WatchItemTipo) => void;
  onStatus: (status: WatchItemStatus) => void;
  onTitulo: (value: string) => void;
  onAno: (value: string) => void;
  onPoster: (value: string) => void;
  onToggleGenero: (id: string) => void;
  onNotaDele: (value: string) => void;
  onNotaDela: (value: string) => void;
  onSelectTmdb: (result: TmdbResult) => void;
  onSelectBook: (result: BookResult) => void;
  onAddTemporada: () => void;
  onRemoveTemporada: (index: number) => void;
  onTemporadaField: (index: number, field: string, value: string) => void;
};

export function CreateWatchItemView(props: CreateWatchItemViewProps) {
  const titleField =
    props.tipo === 'livro' ? (
      <BooksTitleInput
        value={props.titulo}
        onChange={props.onTitulo}
        onSelect={props.onSelectBook}
        required
      />
    ) : (
      <TmdbTitleInput
        tipo={props.tipo}
        value={props.titulo}
        onChange={props.onTitulo}
        onSelect={props.onSelectTmdb}
        required
      />
    );

  const extraFields = (
    <>
      {props.hasSoloGallery && (
        <CreateWatchItemGalleryToggle value={props.gallery} onChange={props.onGallery} />
      )}
      <CreateWatchItemStatusSelect
        value={props.status}
        tipo={props.tipo}
        onChange={props.onStatus}
      />
      {props.tipo === 'serie' && (
        <CreateWatchItemSeasons
          isSolo={props.isSolo}
          temporadas={props.temporadas}
          onAdd={props.onAddTemporada}
          onRemove={props.onRemoveTemporada}
          onChange={props.onTemporadaField}
        />
      )}
      {props.shouldShowNotas && (
        <CreateWatchItemNotes
          isSolo={props.isSolo}
          notaDele={props.notaDele}
          notaDela={props.notaDela}
          onNotaDele={props.onNotaDele}
          onNotaDela={props.onNotaDela}
        />
      )}
      <CreateWatchItemGeneros
        generos={props.generos}
        selectedIds={props.generosIds}
        alert={props.genreAlert}
        onToggle={props.onToggleGenero}
      />
    </>
  );

  return (
    <div className="min-h-full bg-[#050505] text-white">
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-5 pb-28 pt-4 md:px-10 md:pb-12 md:pt-10">
        <header className="mb-5 md:mb-8">
          <button
            type="button"
            onClick={props.onBack}
            className="mb-0 flex items-center gap-2 text-zinc-300 transition-colors hover:text-white md:mb-4 md:text-sm md:text-zinc-400"
          >
            <ArrowLeft size={20} />
            <span className="hidden md:inline">Acervo</span>
            <span className="text-xl font-bold text-white md:hidden">Novo título</span>
          </button>
          <h1 className="hidden text-4xl font-bold tracking-tight md:block">Novo título</h1>
        </header>

        <form id="watch-item-form" onSubmit={props.onSubmit} className="flex flex-1 flex-col">
          <div className="mb-5 md:hidden">
            <CreateWatchItemTipoTabs value={props.tipo} onChange={props.onTipo} />
          </div>

          <div className="grid grid-cols-[118px_minmax(0,1fr)] items-start gap-x-4 gap-y-5 md:grid-cols-[220px_minmax(0,1fr)] md:gap-x-10 md:gap-y-5">
            <CreateWatchItemPoster
              posterUrl={props.posterUrl}
              onChange={props.onPoster}
              className="md:row-span-6"
            />

            <div className="hidden md:block">
              <CreateWatchItemTipoTabs value={props.tipo} onChange={props.onTipo} />
            </div>

            <div className="flex flex-col gap-3 md:flex-row md:items-end md:gap-3">
              <div className="min-w-0 flex-1">{titleField}</div>
              <CreateWatchItemYearField value={props.anoLancamento} onChange={props.onAno} />
            </div>

            <div className="col-span-2 flex flex-col gap-5 md:col-span-1 md:col-start-2">
              {extraFields}
            </div>
          </div>

          {props.errorMessage && (
            <p className="mt-4 text-center text-sm text-red-400 md:text-right">{props.errorMessage}</p>
          )}

          <div className="mt-8 hidden border-t border-white/10 pt-6 md:flex md:justify-end">
            <SubmitButton isPending={props.isPending} />
          </div>
        </form>
      </div>

      <div
        className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#050505] via-[#050505] to-transparent px-5 pt-6 md:hidden"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <SubmitButton isPending={props.isPending} fullWidth />
      </div>
    </div>
  );
}

function SubmitButton({ isPending, fullWidth }: { isPending: boolean; fullWidth?: boolean }) {
  return (
    <button
      type="submit"
      form="watch-item-form"
      disabled={isPending}
      className={`flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3.5 text-sm font-bold text-black transition-opacity disabled:opacity-60 ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      {isPending ? (
        <>
          <Loader2 size={16} className="animate-spin" />
          Salvando...
        </>
      ) : (
        'Salvar no acervo'
      )}
    </button>
  );
}
