# Filmin

PWA para organizar **filmes, séries e livros**, para usar sozinho (**Solo**) ou em dupla (**Duo**).
Ajuda a decidir "o que assistir/ler" e deixa a experiência mais divertida.

Principais recursos:

- **Match** e **Escolha Rápida** para decidir o que ver ou ler
- **Conquistas**, **streak** (sequência de dias) e **retrospectiva**
- **Theo**, assistente de IA
- Notas independentes por pessoa no modo Duo

## Stack

Monorepo com npm workspaces (`apps/api` e `apps/web`).

| Parte | Tecnologias |
|---|---|
| Web (`apps/web`) | Next.js 16 (App Router), React 19, Tailwind CSS 4, Framer Motion, TanStack Query, Supabase SSR |
| API (`apps/api`) | NestJS 11, TypeORM, PostgreSQL (Supabase), Groq SDK, SSE (notificações) |
| Deploy | Vercel (web) e Render (api) |
| Integrações | TMDB (filmes e séries), Google Books (livros), Groq (IA do Theo) |

## Como rodar localmente

Pré-requisitos: Node.js, npm e Docker (o Supabase CLI roda a stack local em Docker).

```bash
npm install
npm run db:start     # sobe Postgres + Auth local (Docker)
npm run db:migrate   # aplica as migrations
npm run db:seed      # cria usuários de teste e dados de exemplo
npm run dev          # web em :3000 e api em :3001
```

Antes de subir, crie os arquivos de ambiente a partir dos exemplos:

- `apps/api/.env` a partir de `apps/api/.env.example`
- `apps/web/.env` a partir de `apps/web/.env.example` (a `ANON_KEY` local aparece em `npm run db:status`)

A intro de abertura aparece em `/` e `/login`, uma vez por sessão do navegador. O motor da
animação é copiado para `apps/web/public/assets/rive/` por um script que roda antes de `dev` e
`build` (os `.wasm` não são versionados). Os avisos de licença MIT do motor e da integração estão em
[`apps/web/public/assets/rive/LICENSE.txt`](apps/web/public/assets/rive/LICENSE.txt).

Para conferir:

- `GET http://localhost:3001/health` responde se a API está no ar
- Swagger (documentação da API): `http://localhost:3001/docs`
- Supabase Studio: `http://127.0.0.1:54323`

Usuários de teste, códigos de convite e detalhes do ambiente local estão em
[`.claude/context/dev-environment.md`](.claude/context/dev-environment.md).

### Outros comandos

| Comando | O que faz |
|---|---|
| `npm run lint` | Lint dos workspaces |
| `npm run format` | Formata com Prettier |
| `npm run db:stop` | Derruba a stack local |
| `npm run db:reset` | Migrations + seed |
| `npm run db:check` | Valida as migrations em banco limpo (rodar antes de PR) |

`db:seed` e `db:reset` só rodam em ambiente local (`APP_ENV=development`).

## Variáveis de ambiente

Apenas os **nomes**. Os valores ficam em arquivos `.env` locais (não versionados) e nos painéis da Vercel e do Render.

**API** (`apps/api/.env.example`):
`PORT`, `APP_ENV`, `DATABASE_URL`, `DATABASE_SSL`, `FRONTEND_URL`, `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `TMDB_API_KEY`, `GROQ_API_KEY`, `GOOGLE_BOOKS_API_KEY`,
`FAMILY_EMAIL_PAI`, `FAMILY_EMAIL_MAE`

**Web** (`apps/web/.env.example`):
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL`

## Testes

- `apps/web`: testes e2e com Playwright (`apps/web/e2e/`): login, busca e intro de abertura. Rode com `npm run test:e2e` (detalhes e variáveis no [`AGENTS.md`](AGENTS.md)).
- CI: o GitHub Actions (`.github/workflows/e2e.yml`) roda esses testes em PRs para `develop`.
- `apps/api`: há configuração do Jest, mas nenhum script `test` no `package.json`. Existe um único teste e2e (`apps/api/test/app.e2e-spec.ts`) que espera `Hello World!` em `/` e provavelmente está desatualizado.

Além disso, a validação é manual, mais `npm run lint` e `npm run db:check`.

## Estrutura do projeto

```
apps/
  api/src/modules/   módulos NestJS (auth, groups, profiles, watch-items, tmdb, books,
                     theo, streak, achievements, stats, notifications, nudges, ...)
  web/src/
    app/             rotas (App Router)
    components/      componentes de interface
    lib/             API client, hooks, Supabase, utilitários
    types/           tipos compartilhados do front
supabase/            configuração do Supabase local
.claude/             contexto do projeto (dev-environment, system-resume, feats)
brain.md             visão geral do domínio
roadmap.md           planejamento
```

`brain.md`, `roadmap.md` e `.claude/` complementam este README. Quando divergirem, vale o que está aqui e nos `package.json`.

## Fluxo de desenvolvimento

Cada mudança segue estas etapas, com apoio de IA.

```mermaid
flowchart LR
  P[Planejamento] --> T{Tem tela?}
  T -- sim --> D[Design] --> A{Animação<br/>solicitada?}
  T -- não --> I[Implementação]
  A -- não --> I
  A -- sim --> N[Animação] --> I
  I --> E[Testes] --> R[Revisão]
```

| Etapa | O que acontece |
|---|---|
| Planejamento | A ideia vira uma issue com escopo e critérios de aceite |
| Design | Só quando há tela, e é aprovado antes de implementar |
| Animação | Só quando solicitada |
| Implementação | Em branch própria, com PR para `develop` |
| Testes | Como usuário, com Playwright no GitHub Actions. Hoje cobrem login, busca e intro (ver [Testes](#testes)) |
| Revisão | Qualidade e segurança do PR |

- Se uma etapa reprovar, a mudança volta à etapa anterior, com o motivo registrado na issue.
- Tarefas e status ficam nas Issues do GitHub.
- O merge na `main` é manual, feito pelo mantenedor do repositório.

## Para agentes de IA

Leia o [`AGENTS.md`](AGENTS.md).
