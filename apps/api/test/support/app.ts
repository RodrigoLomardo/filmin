import { randomUUID } from 'crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from 'pg';
import request from 'supertest';
import { DataSource } from 'typeorm';

/**
 * Sobe a API inteira contra um Postgres LOCAL e descartável.
 * Só a validação do token é simulada: o token é o id do usuário no Auth.
 */
jest.setTimeout(30000);

const LOCAL = ['localhost', '127.0.0.1'];

export interface Ctx {
  app: INestApplication;
  db: DataSource;
  close: () => Promise<void>;
}

export async function startApp(): Promise<Ctx> {
  const base = process.env.TEST_DB_URL;
  if (!base || !LOCAL.includes(new URL(base).hostname)) {
    throw new Error('Defina TEST_DB_URL apontando para um Postgres local.');
  }

  const name = `filmin_test_${randomUUID().replace(/-/g, '')}`;
  await admin(base, `CREATE DATABASE ${name}`);
  const url = new URL(base);
  url.pathname = `/${name}`;

  Object.assign(process.env, {
    DATABASE_URL: url.toString(),
    DATABASE_SSL: 'false',
    APP_ENV: 'development',
    SUPABASE_URL: 'http://127.0.0.1:1',
    SUPABASE_SERVICE_ROLE_KEY: 'x',
    TMDB_API_KEY: 'x',
    GROQ_API_KEY: 'x',
    GOOGLE_BOOKS_API_KEY: 'x',
  });

  const schema = new DataSource({
    type: 'postgres',
    url: url.toString(),
    entities: [`${__dirname}/../../src/**/*.entity.ts`],
    synchronize: true,
  });
  await schema.initialize();
  await schema.destroy();

  // importados aqui para já lerem as variáveis acima
  const { AppModule } = require('../../src/app.module');
  const { SupabaseJwksService } = require('../../src/modules/auth/services/supabase-jwks.service');

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(SupabaseJwksService)
    .useValue({
      verify: async (token: string) => ({ sub: token, email: `${token}@example.test` }),
    })
    .compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );
  await app.init();

  return {
    app,
    db: app.get(DataSource),
    close: async () => {
      await app.close();
      await admin(base, `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    },
  };
}

async function admin(url: string, sql: string) {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

export interface User {
  id: string;
  token: string;
  email: string;
}

export async function createUser(
  ctx: Ctx,
  data: { firstName?: string | null; lastName?: string | null; isPrivate?: boolean } = {},
): Promise<User> {
  const token = randomUUID();
  const email = `${token}@example.test`;
  const saved = await ctx.db
    .getRepository('Profile')
    .save({ supabaseUserId: token, email, ...data });
  return { id: saved.id, token, email };
}

export async function createGroup(
  ctx: Ctx,
  tipo: 'solo' | 'duo',
  members: User[],
  inviteCode: string | null = null,
): Promise<string> {
  const { GroupTipo } = require('../../src/common/enums/group-tipo.enum');
  const group = await ctx.db
    .getRepository('Group')
    .save({ tipo: tipo === 'duo' ? GroupTipo.DUO : GroupTipo.SOLO, inviteCode });
  for (const m of members) {
    await ctx.db.getRepository('GroupMember').save({ groupId: group.id, profileId: m.id });
  }
  return group.id;
}

export function api(ctx: Ctx, user?: User) {
  const send = (method: 'get' | 'post' | 'patch', path: string) => {
    const req = request(ctx.app.getHttpServer())[method](path);
    return user ? req.set('Authorization', `Bearer ${user.token}`) : req;
  };
  return {
    get: (path: string) => send('get', path),
    post: (path: string, body?: object) => (body ? send('post', path).send(body) : send('post', path)),
    patch: (path: string, body: object) => send('patch', path).send(body),
  };
}
