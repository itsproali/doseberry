/**
 * Encrypted on-device storage (PRD §13): one SQLCipher database for the offline cache and the
 * dose queue. The key is random per install and lives in the OS keystore (SecureStore).
 */
import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

const KEY_NAME = 'doseberry.dbKey';
const DB_NAME = 'doseberry.db';

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

async function databaseKey(): Promise<string> {
  const existing = await SecureStore.getItemAsync(KEY_NAME);
  if (existing && /^[0-9a-f]{64}$/.test(existing)) return existing;
  const key = toHex(getRandomBytes(32));
  await SecureStore.setItemAsync(KEY_NAME, key);
  return key;
}

async function open(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(DB_NAME);
  // A raw 256-bit key (hex literal), so no passphrase derivation is needed.
  await db.execAsync(`PRAGMA key = "x'${await databaseKey()}'"`);
  // Without SQLCipher in the binary, PRAGMA key silently does nothing: refuse to store data.
  const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  if (!cipher?.cipher_version) {
    await db.closeAsync();
    throw new Error('Encrypted storage is unavailable');
  }
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS dose_queue (
      id TEXT PRIMARY KEY NOT NULL,
      created_at TEXT NOT NULL,
      entry TEXT NOT NULL
    );
  `);
  return db;
}

let db: Promise<SQLiteDatabase> | null = null;

/** The encrypted database, opened once. Rejects when encryption isn't available. */
export function secureDb(): Promise<SQLiteDatabase> {
  db ??= open().catch((err: unknown) => {
    db = null;
    throw err;
  });
  return db;
}

/** Key-value storage for the query cache persister. */
export const secureKv = {
  async getItem(key: string): Promise<string | null> {
    const row = await (
      await secureDb()
    ).getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
    return row?.value ?? null;
  },
  async setItem(key: string, value: string): Promise<void> {
    await (
      await secureDb()
    ).runAsync(
      'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      value,
    );
  },
  async removeItem(key: string): Promise<void> {
    await (await secureDb()).runAsync('DELETE FROM kv WHERE key = ?', key);
  },
};

/** Signing out: nothing from this account stays on the phone. */
export async function wipeSecureDb(): Promise<void> {
  const database = await secureDb();
  await database.execAsync('DELETE FROM kv; DELETE FROM dose_queue;');
}
