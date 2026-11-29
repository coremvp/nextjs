import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { after } from 'next/server';
import postgres from 'postgres';
import { cache } from 'react';

import * as schema from './models';

type Database = PostgresJsDatabase<typeof schema>;

declare global {
  var __coremvpNextjsSql: ReturnType<typeof postgres> | undefined;
  var __coremvpNextjsDb: Database | undefined;
}

const isCloudflareWorker = () =>
  typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

export const hasDatabaseConnection = () => {
  if (!isCloudflareWorker()) return Boolean(process.env.DATABASE_URL);
  const { env } = getCloudflareContext();
  return Boolean((env as { HYPERDRIVE?: { connectionString?: string } }).HYPERDRIVE?.connectionString);
};

const createWorkerDatabase = () => {
  const { env } = getCloudflareContext();
  const connectionString = (env as { HYPERDRIVE?: { connectionString?: string } })
    .HYPERDRIVE?.connectionString;

  if (!connectionString) {
    throw new Error('Missing HYPERDRIVE database binding for Cloudflare Workers.');
  }

  const client = postgres(connectionString, {
    max: 5,
    prepare: true,
    fetch_types: false,
    connect_timeout: 10,
    idle_timeout: 5,
    max_lifetime: 60,
  });

  return { client, db: drizzle(client, { schema }) };
};

type WorkerDatabase = ReturnType<typeof createWorkerDatabase>;
type DatabaseRequest = { database?: WorkerDatabase; closed: boolean };
const databaseRequest = new AsyncLocalStorage<DatabaseRequest>();

// Hono handlers do not participate in React's render cache. Own their client
// for exactly one API request and close it after all handler work has settled.
export const withDatabaseRequest = async <T>(work: () => T | Promise<T>): Promise<T> => {
  if (!isCloudflareWorker()) return work();

  const request: DatabaseRequest = { closed: false };
  return databaseRequest.run(request, async () => {
    try {
      return await work();
    } finally {
      request.closed = true;
      await request.database?.client.end({ timeout: 5 });
    }
  });
};

// Server-rendered pages have a different lifecycle from API handlers. React
// deduplicates within their render; Next's after hook owns terminal cleanup.
const getRenderDatabase = cache(() => {
  const database = createWorkerDatabase();
  after(async () => {
    await database.client.end({ timeout: 5 });
  });
  return database.db;
});

export const getDb = (): Database => {
  if (isCloudflareWorker()) {
    const request = databaseRequest.getStore();
    if (!request) return getRenderDatabase();
    if (request.closed) throw new Error('The database request has already completed.');
    request.database ??= createWorkerDatabase();
    return request.database.db;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('Missing DATABASE_URL. This application uses Postgres for app data.');
  }

  const client = globalThis.__coremvpNextjsSql ?? postgres(databaseUrl, {
    max: 5,
    prepare: false,
  });
  globalThis.__coremvpNextjsSql ??= client;
  globalThis.__coremvpNextjsDb ??= drizzle(client, { schema });
  return globalThis.__coremvpNextjsDb;
};

export type DatabaseClient = ReturnType<typeof getDb>;
