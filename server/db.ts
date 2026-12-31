import Database from 'better-sqlite3'

export type Db = Database.Database

export function openDb(path: string): Db {
  const db = new Database(path)
  db.pragma('journal_mode = WAL')
  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      checked    INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      position   INTEGER NOT NULL DEFAULT 0
    )
  `)
  migrate(db)
  return db
}

/** Databases created before reordering lack `position`; seed it from insertion order. */
function migrate(db: Db): void {
  const cols = db.prepare('PRAGMA table_info(items)').all() as { name: string }[]
  if (cols.some((c) => c.name === 'position')) return
  db.transaction(() => {
    db.exec('ALTER TABLE items ADD COLUMN position INTEGER NOT NULL DEFAULT 0')
    db.exec('UPDATE items SET position = rowid')
  })()
}
