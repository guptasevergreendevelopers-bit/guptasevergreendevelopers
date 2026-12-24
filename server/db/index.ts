import path from 'node:path';
import type { Db } from './types.js';
import { FileDb } from './file.js';
import { MongoDb } from './mongo.js';

export type DbEnv = {
  MONGODB_URI?: string;
  MONGODB_DB?: string;
  VERCEL?: string;
  NODE_ENV?: string;
  DEV_DB_FILE?: string;
};

export class NotConfiguredError extends Error {}

let cached: Db | null = null;

export function getDb(env: DbEnv): Db {
  if (cached) return cached;
  if (env.MONGODB_URI) {
    cached = new MongoDb(env.MONGODB_URI, env.MONGODB_DB || 'gupta_evergreen');
  } else if (env.VERCEL || env.NODE_ENV === 'production') {
    throw new NotConfiguredError('MONGODB_URI is not set');
  } else {
    // Local development without a database: keep everything in a JSON file.
    cached = new FileDb(env.DEV_DB_FILE || path.resolve('.data/dev-db.json'));
  }
  return cached;
}

/** For tests. */
export function setDbForTests(db: Db | null) {
  cached = db;
}
