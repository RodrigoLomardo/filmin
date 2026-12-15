'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import type { IntroPlayerProps } from './intro-player';
import { INTRO_SESSION_KEY } from './intro-session';

const ROTAS = ['/', '/login'];
/** Prazo para baixar motor e arquivo; passou disso, segue sem intro. */
const LIMITE_CARGA_MS = 800;
/** Segurança caso o fim da animação não seja avisado. */
const LIMITE_TOCANDO_MS = 2200;

type Fim = 'concluida' | 'pulada';

/** Estado exposto em <html data-intro>: carregando, tocando, concluida ou pulada. */
function marcar(estado: 'carregando' | 'tocando' | Fim) {
  document.documentElement.dataset.intro = estado;
}

const jaPulada = () => document.documentElement.dataset.intro === 'pulada';
const semAssinatura = () => () => {};

export function IntroGate({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  // Só a primeira rota carregada decide; navegar depois não dispara a intro.
  const [elegivel] = useState(() => ROTAS.includes(pathname));
  const pulada = useSyncExternalStore(semAssinatura, jaPulada, () => false);
  const [fim, setFim] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [Player, setPlayer] = useState<ComponentType<IntroPlayerProps> | null>(null);
  const prazo = useRef<ReturnType<typeof setTimeout>>(undefined);

  const encerrar = useCallback((resultado: Fim) => {
    clearTimeout(prazo.current);
    marcar(resultado);
    setFim(true);
  }, []);

  const aoIniciar = useCallback(() => {
    clearTimeout(prazo.current);
    marcar('tocando');
    prazo.current = setTimeout(() => encerrar('concluida'), LIMITE_TOCANDO_MS);
  }, [encerrar]);
  const aoSair = useCallback(() => setSaindo(true), []);
  const aoConcluir = useCallback(() => encerrar('concluida'), [encerrar]);
  const aoFalhar = useCallback(() => encerrar('pulada'), [encerrar]);

  useEffect(() => {
    // `jaPulada`: o script do layout marca quando a sessão já viu a intro.
    if (!elegivel || jaPulada()) return;
    let ativo = true;
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // armazenamento bloqueado: a intro pode repetir, sem prejuízo ao acesso
    }
    marcar('carregando');
    prazo.current = setTimeout(aoFalhar, LIMITE_CARGA_MS);
    import('./intro-player')
      .then((modulo) => {
        if (ativo) setPlayer(() => modulo.default);
      })
      .catch(aoFalhar);
    return () => {
      ativo = false;
      clearTimeout(prazo.current);
    };
  }, [elegivel, aoFalhar]);

  const ativa = elegivel && !pulada && !fim;

  return (
    <>
      {ativa && (
        <div
          aria-hidden="true"
          data-intro-overlay
          className={`fixed inset-0 z-[1000] flex items-center justify-center bg-[#050505] transition-opacity duration-300 ${
            saindo ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="size-[min(100vw,100vh,520px)] [@media(min-width:1024px)_and_(max-height:768px)]:size-[min(100vw,100vh,480px)]">
            {Player && <Player onStart={aoIniciar} onExit={aoSair} onDone={aoConcluir} onError={aoFalhar} />}
          </div>
        </div>
      )}
      {/* Inerte enquanto a intro cobre a tela: nada por baixo recebe foco ou clique.
          Fica sempre na mesma posição para o conteúdo não remontar. */}
      <div id="conteudo-app" className="h-full" inert={ativa}>
        {children}
      </div>
    </>
  );
}
