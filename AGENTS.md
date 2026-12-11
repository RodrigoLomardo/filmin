# AGENTS.md

Regras para agentes de IA (e pessoas) neste repositório. Para detalhes, leia o
[`README.md`](README.md) e os arquivos em `.claude/context/` (`dev-environment.md`,
`system-resume.md`, `auth-resume.md`) em vez de duplicar o conteúdo aqui.

## Comandos

- `npm run dev`: sobe web (:3000) e api (:3001)
- `npm run lint`: rodar antes de abrir PR
- `npm run db:check`: rodar antes de PR que tenha migration
- Não há testes automatizados nem CI hoje (veja o README).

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
