import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../../config/env.js';
import { LocalStorageProvider } from './local-storage.provider.js';

// src/services/storage/index.js -> server/
const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

let cached = null;

/**
 * Returns the configured storage provider. New providers (S3, GCS, Azure Blob)
 * only need to implement the LocalStorageProvider contract and be registered here.
 */
export function getStorage() {
  if (cached) return cached;

  if (env.storage.provider === 'local') {
    cached = new LocalStorageProvider({
      baseDir: path.resolve(SERVER_ROOT, env.storage.localDir),
    });
    return cached;
  }

  throw new Error(
    `Storage provider "${env.storage.provider}" is not configured. Supported providers: local.`
  );
}

export async function initStorage() {
  const storage = getStorage();
  await storage.init();
  return storage;
}
