/** Crédito do modelo do foguinho (CC BY 4.0). Texto discreto, para o rodapé de Configurações. */
export function CreditoIcone() {
  const link = 'underline underline-offset-2 hover:text-zinc-400';
  return (
    <p className="px-1 pb-2 pt-4 text-center text-[11px] leading-relaxed text-zinc-600">
      Ícone do foguinho baseado em{' '}
      <a
        href="https://rive.app/marketplace/27337-51650-dynamic-streak-fire/"
        target="_blank"
        rel="noopener noreferrer"
        className={link}
      >
        &quot;Dynamic streak fire&quot;
      </a>
      , de aristote (
      <a
        href="https://creativecommons.org/licenses/by/4.0/"
        target="_blank"
        rel="noopener noreferrer"
        className={link}
      >
        CC BY 4.0
      </a>
      ). Cores e movimento modificados.
    </p>
  );
}
