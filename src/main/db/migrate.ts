import { readdirSync, readFileSync, existsSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'

const MIGRATIONS_DIR = join(__dirname, 'migrations')
const STATEMENT_BREAKPOINT = '--> statement-breakpoint'

/**
 * Chay toan bo file *.sql trong thu muc migrations theo thu tu ten file (drizzle-kit
 * dat ten co so thu tu dang 0000_, 0001_...). Tu quan ly bang "__drizzle_migrations"
 * de biet migration nao da chay, tranh chay lai.
 *
 * Khong dung migrator rieng cua tung driver drizzle-orm vi sqlite-proxy (adapter dang
 * dung, xem client.ts) khong co migrator di kem - tu doc file SQL va thuc thi truc
 * tiep qua node:sqlite la cach don gian, minh bach, de kiem tra nhat.
 */
export function runMigrations(sqlite: DatabaseSync): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS __drizzle_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  const applied = new Set(
    (sqlite.prepare('SELECT filename FROM __drizzle_migrations').all() as Array<{ filename: string }>).map(
      (r) => r.filename
    )
  )

  if (!existsSync(MIGRATIONS_DIR)) return

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()

  for (const file of files) {
    if (applied.has(file)) continue

    const content = readFileSync(join(MIGRATIONS_DIR, file), 'utf-8')
    const statements = content
      .split(STATEMENT_BREAKPOINT)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)

    sqlite.exec('BEGIN')
    try {
      for (const statement of statements) {
        sqlite.exec(statement)
      }
      sqlite.prepare('INSERT INTO __drizzle_migrations (filename) VALUES (?)').run(file)
      sqlite.exec('COMMIT')
    } catch (err) {
      sqlite.exec('ROLLBACK')
      throw new Error(`Lỗi khi chạy migration "${file}": ${err instanceof Error ? err.message : String(err)}`)
    }
  }
}

/** Sao chep nhanh file DB hien tai ra 1 ban .bak truoc khi thao tac nguy hiem (migration). */
export function snapshotDbFile(dbFilePath: string): string | null {
  if (!existsSync(dbFilePath)) return null
  const bakPath = `${dbFilePath}.before-migration.bak`
  copyFileSync(dbFilePath, bakPath)
  return bakPath
}
