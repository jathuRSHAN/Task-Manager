import Database from "@tauri-apps/plugin-sql";
import { emit } from "@tauri-apps/api/event";

const DB_URL = "sqlite:hangtask.db";
export const DATA_CHANGED = "data-changed";

let dbPromise: Promise<Database> | null = null;

export function db(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = Database.load(DB_URL).catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

export async function select<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db()).select<T[]>(sql, params);
}

export async function execute(sql: string, params: unknown[] = []) {
  return (await db()).execute(sql, params);
}

/** Tells every window (including this one) to reload its data. */
export function notifyChanged() {
  return emit(DATA_CHANGED);
}
