export const INTRO_SESSION_KEY = 'filmin:intro';

/**
 * Roda antes da primeira pintura: quem já viu a intro nesta sessão não vê nem a tela preta
 * (o CSS esconde o overlay renderizado no servidor).
 */
export const INTRO_BOOT_SCRIPT = `try{if(sessionStorage.getItem('${INTRO_SESSION_KEY}'))document.documentElement.dataset.intro='pulada'}catch(e){}`;
