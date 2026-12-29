import type { AppDB } from './db';

export const BACKUP_FORMAT = 'familjetraning-backup';
export const BACKUP_VERSION = 1;
const TABLES = ['kv', 'workouts', 'moves'] as const;
/** Hemligt eller knutet till just den här telefonen – följer inte med i filen och skrivs inte över. */
const LOCAL = ['intervalsApiKey', 'member', 'pushOn'] as const;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  data: Record<string, unknown[]>;
}
type Row = { key: string; value: Record<string, unknown> };

export async function exportAll(db: AppDB): Promise<BackupFile> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  data.kv = (data.kv as Row[])
    .filter((r) => r.key === 'settings')
    .map((r) => ({ ...r, value: Object.fromEntries(Object.entries(r.value).filter(([k]) => !(LOCAL as readonly string[]).includes(k))) }));
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

export function validateBackup(x: unknown): asserts x is BackupFile {
  const b = x as BackupFile | null;
  if (!b || b.format !== BACKUP_FORMAT || !b.data || typeof b.data !== 'object' || !Array.isArray(b.data.workouts)) throw new Error('Filen är inte en säkerhetskopia från appen.');
  if (b.version > BACKUP_VERSION) throw new Error('Kopian är från en nyare version av appen.');
}

/** Ersätter all träningsdata med filens innehåll. Allt eller inget. */
export async function importAll(db: AppDB, file: unknown): Promise<void> {
  validateBackup(file);
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    const cur = ((await db.kv.get('settings'))?.value ?? {}) as Record<string, unknown>;
    for (const t of ['workouts', 'moves'] as const) {
      await db.table(t).clear();
      await db.table(t).bulkPut(file.data[t] ?? []);
    }
    const imp = (file.data.kv as Row[] | undefined)?.find((r) => r.key === 'settings')?.value;
    if (imp) {
      const value = { ...imp };
      for (const k of LOCAL) {
        delete value[k];
        if (k in cur) value[k] = cur[k];
      }
      await db.kv.put({ key: 'settings', value });
    }
  });
}
