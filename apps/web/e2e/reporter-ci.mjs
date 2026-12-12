// Reporter do CI: mostra só nome e status, sem texto de erro (o log do Actions é público).
// printsToStdio impede o Playwright de acrescentar o reporter padrão, que imprime os erros.
export default class ReporterCi {
  printsToStdio() {
    return true;
  }
  onTestEnd(test, result) {
    console.log(`e2e: ${test.title} | ${result.status}`);
  }
  onError() {
    console.log('e2e: erro fora de um teste (detalhes omitidos no CI)');
  }
  onEnd(result) {
    console.log(`e2e: fim | ${result.status}`);
  }
}
