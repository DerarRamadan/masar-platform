import { applySchemaDdl, createDatabase, DEFAULT_DB_PATH } from './index';

const bundle = createDatabase(DEFAULT_DB_PATH);
applySchemaDdl(bundle.sqlite);

const fkRow = bundle.sqlite.query<{ foreign_keys: number }, []>('PRAGMA foreign_keys;').get();
const tables = bundle.sqlite
  .query<{ name: string }, []>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name;"
  )
  .all();

console.log(`[db:push] SQLite database ready at ${bundle.dbPath}`);
console.log(`[db:push] PRAGMA foreign_keys = ${fkRow?.foreign_keys ?? 0}`);
console.log(`[db:push] Verified ${tables.length} Drizzle tables: ${tables.map((t) => t.name).join(', ')}`);
bundle.sqlite.close();
