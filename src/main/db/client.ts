import { DatabaseSync, backup as sqliteBackupFn } from 'node:sqlite'
import { drizzle } from 'drizzle-orm/sqlite-proxy'
import * as schema from './schema'

export { sqliteBackupFn as sqliteBackup }

/**
 * Drizzle chua co adapter chinh thuc on dinh cho node:sqlite (chi co o ban 1.0.0-rc,
 * chua phu hop dung cho san pham that). sqlite-proxy la adapter CHINH THUC, on dinh,
 * nhan vao 1 ham thuc thi SQL bat ky - o day ta cam truc tiep DatabaseSync cua
 * node:sqlite (built-in Node 22.5+, khong can build native/node-gyp) vao duoi dang
 * "proxy". API cua sqlite-proxy la async (tra Promise) du ham truyen vao chay dong bo
 * ben trong - dieu nay OK vi node:sqlite's DatabaseSync von thuc thi dong bo, ta chi
 * boc no vao 1 Promise.resolve() de khop kieu, khong co I/O bat dong bo that su.
 */
export type AppDb = ReturnType<typeof drizzle<typeof schema>>

let sqlite: DatabaseSync | null = null
let db: AppDb | null = null

function toRows(rawRows: unknown[]): unknown[][] {
  return rawRows.map((row) => Object.values(row as Record<string, unknown>))
}

/**
 * node:sqlite (khac better-sqlite3) khong tu chuyen JS boolean/undefined thanh
 * gia tri SQLite hop le khi bind tham so - phai tu convert: true/false -> 1/0,
 * undefined -> null. Cac kieu con lai (number, string, null, Buffer) giu nguyen.
 */
function toBindableParams(params: unknown[]): unknown[] {
  return params.map((p) => {
    if (typeof p === 'boolean') return p ? 1 : 0
    if (p === undefined) return null
    return p
  })
}

export function openDatabase(filePath: string): AppDb {
  if (sqlite) {
    sqlite.close()
  }
  sqlite = new DatabaseSync(filePath)
  sqlite.exec('PRAGMA journal_mode = WAL')
  sqlite.exec('PRAGMA foreign_keys = ON')
  sqlite.exec('PRAGMA synchronous = FULL')

  const currentSqlite = sqlite

  db = drizzle(async (sql, params, method) => {
    const stmt = currentSqlite.prepare(sql)
    const bound = toBindableParams(params)
    if (method === 'run') {
      stmt.run(...(bound as never[]))
      return { rows: [] }
    }
    if (method === 'get') {
      // sqlite-proxy mong "rows" cua method 'get' la 1 MANG PHANG gia tri cua
      // dung 1 dong (khong phai mang long [ [...] ]) - xem mapGetResult trong
      // drizzle-orm/sqlite-proxy/session.js: no dung truc tiep "rows" lam row.
      // QUAN TRONG: khi KHONG co hang nao, phai tra ve rows: undefined (khong
      // phai mang rong []) - mapGetResult chi coi "khong co hang" dung khi
      // rows la falsy; [] van la truthy trong JS nen se bi map nham thanh 1
      // hang voi cac cot rong/mac dinh thay vi tra ve undefined that su.
      const row = stmt.get(...(bound as never[]))
      return { rows: (row ? Object.values(row as Record<string, unknown>) : undefined) as unknown[] }
    }
    // 'all' va 'values'
    const rows = stmt.all(...(bound as never[]))
    return { rows: toRows(rows) }
  }, { schema })

  return db
}

export function getDb(): AppDb {
  if (!db) {
    throw new Error('Database chua duoc khoi tao. Goi openDatabase() truoc.')
  }
  return db
}

export function getRawSqlite(): DatabaseSync {
  if (!sqlite) {
    throw new Error('Database chua duoc khoi tao. Goi openDatabase() truoc.')
  }
  return sqlite
}

export function closeDatabase(): void {
  if (sqlite) {
    sqlite.close()
    sqlite = null
    db = null
  }
}

/**
 * Kiem tra toan ven file SQLite, dung truoc khi cho phep mo ung dung.
 * Voi file hong nang (vd header/page bi ghi de), node:sqlite nem exception ngay
 * khi mo hoac khi chay PRAGMA thay vi tra ve danh sach loi nhu better-sqlite3 -
 * ca hai truong hop deu duoc coi la "khong toan ven" (tra ve false).
 */
export function checkIntegrity(filePath: string): boolean {
  try {
    const checkDb = new DatabaseSync(filePath, { readOnly: true })
    try {
      const rows = checkDb.prepare('PRAGMA integrity_check').all() as Array<{ integrity_check: string }>
      return rows.length === 1 && rows[0].integrity_check === 'ok'
    } finally {
      checkDb.close()
    }
  } catch {
    return false
  }
}
