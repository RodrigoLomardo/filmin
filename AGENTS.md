# AGENTS.md

Regras para agentes de IA (e pessoas) neste repositório. Para detalhes, leia o
[`README.md`](README.md) e os arquivos em `.claude/context/` (`dev-environment.md`,
`system-resume.md`, `auth-resume.md`) em vez de duplicar o conteúdo aqui.

## Comandos

- `npm run dev`: sobe web (:3000) e api (:3001)
- `npm run lint`: rodar antes de abrir PR
- `npm run db:check`: rodar antes de PR que tenha migration
- `npm run test:e2e`: teste e2e com Playwright (veja a seção Testes)

## Convenções de código

- Nomes de arquivo em kebab-case
- Comentários em português (BR)
- Arquivos com até 300 linhas
- API: DTOs em `dto/`, entidades em `entities/`
- Web: hooks com prefixo `use-`

## Regras de negócio

- Os dados são isolados por `group_id`
- Integrações (TMDB, Google Books) sempre passam pelo backend
- O streak é calculado no backend
- No modo Duo, as notas de cada pessoa são independentes

## Banco de dados

- `db:seed` e `db:reset` só em ambiente local (`APP_ENV=development`)
- Migration nova exige `npm run db:check`
- `apps/api/src/database/data-source.ts` deve listar **todas** as entidades; com a lista incompleta, `migration:generate` gera `DROP TABLE`
- Migration em produção é um passo manual e deliberado, nunca automático

## Segurança

- Nunca commitar `.env` nem imprimir chaves em logs, PRs ou chat
- Em `.env.example` ficam só nomes de variáveis, sem valores
- As chaves de TMDB e Groq são compartilhadas com produção: cuidado com a quota
- Previews da Vercel apontam para a API e o banco de **produção**: não crie nem edite dados por elas

## Fluxo de trabalho

- Branch a partir de `develop`, no formato `tipo/numero-descricao` (ex.: `docs/21-readme-agents`)
- PR para `develop`; nunca push direto na `main`

## Testes

- Testes da API (Jest): `npm test` em `apps/api`. Precisam de `TEST_DB_URL` apontando para um Postgres **local** e descartável; cada teste cria e apaga o próprio banco.
- Há 1 teste e2e (Playwright) em `apps/web/e2e/`: faz login com um usuário de teste e confere que a home carrega.
- **Local:** preencha `apps/web/.env` e `apps/api/.env`, suba `npm run dev`, instale o navegador uma vez (`npx playwright install chromium`, dentro de `apps/web`) e rode `USER_TEST_EMAIL=... USER_TEST_PASSWORD=... npm run test:e2e`.
- **Actions:** o workflow `.github/workflows/e2e.yml` roda em PR para `develop` (só PRs do próprio repositório). Como o teste digita e-mail e senha e os artefatos são públicos, o CI **não** envia trace, vídeo, screenshot nem relatório HTML. O artefato `resumo-e2e-*` (7 dias) traz só o nome do teste, status, duração e um tipo genérico de falha, sem texto de erro.
- O usuário de teste é uma conta fixa que já existe no Supabase de testes e precisa ter um grupo Solo. Não crie nem apague contas e dados nesse banco; o CI não roda migrations nem seed.
- Segredos usados (só os nomes): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `USER_TEST_EMAIL`, `USER_TEST_PASSWORD`, `TEST_DATABASE_URL`.
- Para depurar localmente com evidências (relatório HTML sempre gerado; screenshot, vídeo e trace só quando o teste falha), rode com `E2E_EVIDENCIAS=1`. Essas evidências podem conter e-mail, senha e tokens do login: não anexe nem publique. No CI essa variável é ignorada e o log mostra só nome e status do teste. A saída do Playwright vai para um arquivo temporário que não é impresso nem enviado; não remova essa captura.
- Use só conta descartável de testes. Nunca use segredos de produção no CI.
- Mudança na pasta `.github` exige aprovação explícita do usuário. Não use `pull_request_target`.
