import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

let database: Promise<SQLiteDatabase> | undefined;

// El esquema se crea una sola vez al abrir la base. busy_timeout evita esperas indefinidas ante un bloqueo.
const SCHEMA = `
PRAGMA busy_timeout = 2000;
CREATE TABLE IF NOT EXISTS key_values (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS session_drafts (id TEXT PRIMARY KEY NOT NULL, payload TEXT NOT NULL, updated_at TEXT NOT NULL);
`;

export function getDatabase(): Promise<SQLiteDatabase> {
  database ??= openDatabaseAsync('strongerfit.db')
    .then(async (db) => {
      await db.execAsync(SCHEMA);
      return db;
    })
    .catch((error: unknown) => {
      database = undefined;
      throw error;
    });
  return database;
}
