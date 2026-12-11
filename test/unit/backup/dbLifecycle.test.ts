import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { openDatabase, closeDatabase, checkIntegrity, getRawSqlite, sqliteBackup } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { employees, users } from '@main/db/schema'
import {
  createBackup,
  restoreBackup,
  copyToSecondaryLocation,
  pruneAutoDailyBackups,
  deleteBackupFile
} from '@main/backup/backupService'

let workDir: string

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-test-'))
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Vong doi database: migrate + seed', () => {
  it('tao DB moi, chay migration, seed, co the doc lai user admin', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())

    const seedResult = await runSeedIfEmpty(db, workDir)
    expect(seedResult.alreadySeeded).toBe(false)
    expect(seedResult.adminUsername).toBe('admin')

    const allUsers = await db.select().from(users).all()
    expect(allUsers).toHaveLength(1)
    expect(allUsers[0].username).toBe('admin')
    expect(allUsers[0].must_change_password).toBe(true)
  })

  it('seed lan 2 khong tao trung du lieu (idempotent)', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())

    await runSeedIfEmpty(db, workDir)
    const secondResult = await runSeedIfEmpty(db, workDir)
    expect(secondResult.alreadySeeded).toBe(true)

    const allUsers = await db.select().from(users).all()
    expect(allUsers).toHaveLength(1)
  })
})

describe('Ca kiem thu 12: sao luu -> xoa du lieu -> khoi phuc', () => {
  it('du lieu tro lai dung nhu luc sao luu', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const backupsDir = join(workDir, 'backups')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)

    await db
      .insert(employees)
      .values({ employee_code: 'NV001', full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
      .run()

    const backupResult = await createBackup(dbPath, backupsDir, 'MANUAL')
    expect(existsSync(backupResult.filePath)).toBe(true)

    // xoa nhan vien vua tao (mo phong thao tac lam mat du lieu)
    await db.delete(employees).run()
    const afterDelete = await db.select().from(employees).all()
    expect(afterDelete).toHaveLength(0)

    // khoi phuc: dung dung ham production restoreBackup()
    closeDatabase()
    const restoreResult = await restoreBackup(backupResult.filePath, dbPath)
    expect(restoreResult.ok).toBe(true)

    const restoredDb = openDatabase(dbPath)
    const restoredEmployees = await restoredDb.select().from(employees).all()
    expect(restoredEmployees).toHaveLength(1)
    expect(restoredEmployees[0].employee_code).toBe('NV001')
  })
})

describe('Ca kiem thu 13: phat hien file DB hong', () => {
  it('integrity check tra ve false voi file bi ghi de vai byte', () => {
    const dbPath = join(workDir, 'chamcong.db')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    closeDatabase()

    // lam hong file: ghi de vai byte giua file bang du lieu rac
    const corrupt = new DatabaseSync(dbPath)
    corrupt.close()
    const buf = require('node:fs').readFileSync(dbPath)
    for (let i = 100; i < 150 && i < buf.length; i++) {
      buf[i] = 0xff
    }
    writeFileSync(dbPath, buf)

    const ok = checkIntegrity(dbPath)
    expect(ok).toBe(false)
  })

  it('integrity check tra ve true voi file binh thuong', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)
    closeDatabase()

    const ok = checkIntegrity(dbPath)
    expect(ok).toBe(true)
  })
})

describe('Muc 13: sao luu phu (thu muc thu hai)', () => {
  it('chep ban sao luu sang thu muc phu dung', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const backupsDir = join(workDir, 'backups')
    const secondaryDir = join(workDir, 'secondary')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)

    const backupResult = await createBackup(dbPath, backupsDir, 'MANUAL')
    const copyResult = copyToSecondaryLocation(backupResult.filePath, secondaryDir)
    expect(copyResult.ok).toBe(true)

    const copiedPath = join(secondaryDir, require('node:path').basename(backupResult.filePath))
    expect(existsSync(copiedPath)).toBe(true)
  })

  it('tu tao thu muc phu neu chua ton tai', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const backupsDir = join(workDir, 'backups')
    const secondaryDir = join(workDir, 'chua-ton-tai', 'nested')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)

    expect(existsSync(secondaryDir)).toBe(false)
    const backupResult = await createBackup(dbPath, backupsDir, 'MANUAL')
    const copyResult = copyToSecondaryLocation(backupResult.filePath, secondaryDir)
    expect(copyResult.ok).toBe(true)
    expect(existsSync(secondaryDir)).toBe(true)
  })

  it('bao loi ro (khong throw) khi duong dan dich khong hop le', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const backupsDir = join(workDir, 'backups')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)

    const backupResult = await createBackup(dbPath, backupsDir, 'MANUAL')
    // dung ky tu khong hop le lam duong dan tren Windows de buoc mkdir/copy that bai
    const invalidDir = 'Z:\\khong-ton-tai\\<>|?*'
    const copyResult = copyToSecondaryLocation(backupResult.filePath, invalidDir)
    expect(copyResult.ok).toBe(false)
    expect(copyResult.error).toBeTruthy()
  })
})

describe('Xoa 1 ban sao luu cu the (deleteBackupFile)', () => {
  it('xoa dung file, tra ve ok:true', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const backupsDir = join(workDir, 'backups')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)

    const backupResult = await createBackup(dbPath, backupsDir, 'MANUAL')
    expect(existsSync(backupResult.filePath)).toBe(true)

    const result = deleteBackupFile(backupsDir, backupResult.filePath)
    expect(result.ok).toBe(true)
    expect(existsSync(backupResult.filePath)).toBe(false)
  })

  it('bao loi ro khi file khong ton tai, khong throw', () => {
    const backupsDir = join(workDir, 'backups')
    const fakePath = join(backupsDir, 'saoluu_khong-ton-tai.zip')
    const result = deleteBackupFile(backupsDir, fakePath)
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
  })

  it('tu choi xoa neu duong dan nam NGOAI thu muc backups (chan path traversal)', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const backupsDir = join(workDir, 'backups')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)

    // File "nhay" nam ngoai thu muc backups (vd chinh file DB that)
    const outsidePath = dbPath
    const result = deleteBackupFile(backupsDir, outsidePath)
    expect(result.ok).toBe(false)
    expect(existsSync(dbPath)).toBe(true) // chac chan khong bi xoa nham
  })

  it('tu choi xoa neu ten file khong dung dinh dang "saoluu_*.zip"', () => {
    const backupsDir = join(workDir, 'backups')
    mkdirSync(backupsDir, { recursive: true })
    const fakeFile = join(backupsDir, 'khong-phai-backup.txt')
    writeFileSync(fakeFile, 'x')

    const result = deleteBackupFile(backupsDir, fakeFile)
    expect(result.ok).toBe(false)
    expect(existsSync(fakeFile)).toBe(true) // khong bi xoa
  })
})

describe('Chinh sach giu ban sao luu (pruneAutoDailyBackups)', () => {
  it('giu toi da 30 ban gan nhat, xoa phan con lai khi tat ca nam trong cung 1-2 thang', () => {
    const now = new Date()
    const records = Array.from({ length: 40 }, (_, i) => ({
      filePath: join(workDir, `b${i}.zip`),
      createdAt: new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
    }))
    for (const r of records) writeFileSync(r.filePath, 'x')

    const deleted = pruneAutoDailyBackups(records)
    // Ca 40 ban deu nam trong 1-2 thang gan day, nen "1 ban/thang" khong cuu
    // duoc gi them ngoai 30 ban da giu theo quy tac "30 ban gan nhat" - dung
    // 10 ban cu nhat (thu 31-40) bi xoa.
    expect(deleted).toHaveLength(10)
    for (const filePath of deleted) {
      expect(existsSync(filePath)).toBe(false)
    }
    for (const r of records.slice(0, 30)) {
      expect(existsSync(r.filePath)).toBe(true)
    }
  })

  it('giu 1 ban/thang cho ban cu hon 30 ngay nhung trong 24 thang gan nhat (khi da co >=30 ban moi hon)', () => {
    const now = new Date()
    const recent = Array.from({ length: 30 }, (_, i) => ({
      filePath: join(workDir, `recent${i}.zip`),
      createdAt: new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
    }))
    const oldRecord = {
      filePath: join(workDir, 'old.zip'),
      createdAt: new Date(now.getFullYear(), now.getMonth() - 2, 15)
    }
    for (const r of [...recent, oldRecord]) writeFileSync(r.filePath, 'x')

    const deleted = pruneAutoDailyBackups([...recent, oldRecord])
    expect(deleted).not.toContain(oldRecord.filePath)
    expect(existsSync(oldRecord.filePath)).toBe(true)
  })

  it('xoa ban qua 24 thang (khi da co >=30 ban moi hon day no ra khoi top-30)', () => {
    const now = new Date()
    const recent = Array.from({ length: 30 }, (_, i) => ({
      filePath: join(workDir, `recent${i}.zip`),
      createdAt: new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
    }))
    const veryOld = {
      filePath: join(workDir, 'veryold.zip'),
      createdAt: new Date(now.getFullYear() - 3, now.getMonth(), 1)
    }
    for (const r of [...recent, veryOld]) writeFileSync(r.filePath, 'x')

    const deleted = pruneAutoDailyBackups([...recent, veryOld])
    expect(deleted).toContain(veryOld.filePath)
    expect(existsSync(veryOld.filePath)).toBe(false)
  })

  it('CANH BAO: ban qua 24 thang KHONG bi xoa neu tong so ban dang co duoi 30 (ca du lieu 1 nam dau khi app con it ban sao luu)', () => {
    const now = new Date()
    const veryOld = {
      filePath: join(workDir, 'veryold-alone.zip'),
      createdAt: new Date(now.getFullYear() - 3, now.getMonth(), 1)
    }
    writeFileSync(veryOld.filePath, 'x')
    const deleted = pruneAutoDailyBackups([veryOld])
    // Day la hanh vi THUC TE hien tai: vi slice(0,30) luon giu "30 ban gan nhat"
    // cua danh sach duoc truyen vao bat ke tuoi doi, khi tong so ban < 30 thi
    // moi ban - du da qua 24 thang - van nam trong top-30 va duoc giu lai.
    // Chinh sach "xoa sau 24 thang" chi thuc su co hieu luc khi da co >= 30 ban
    // moi hon day no ra khoi slice dau. Day la gioi han thiet ke, khong phai loi
    // code moi, nhung dang duoc ghi lai ro de khong bi hieu nham la da duoc dam bao.
    expect(deleted).toHaveLength(0)
    expect(existsSync(veryOld.filePath)).toBe(true)
  })
})

describe('Ca kiem thu 14: an toan khi "crash" giua luc ghi', () => {
  it('transaction chua COMMIT bi mat het khi mo lai sau crash (atomicity, khong ghi nua vo)', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)

    await db
      .insert(employees)
      .values({ employee_code: 'NV001', full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
      .run()

    const sqlite = getRawSqlite()
    sqlite.exec('BEGIN')
    sqlite
      .prepare('INSERT INTO employees (id, employee_code, full_name, hired_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run('crash-test-id', 'NV999', 'Chưa commit', '2026-01-01', new Date().toISOString(), new Date().toISOString())

    // Mo phong crash: dong tien trinh dot ngot GIUA transaction, khong goi COMMIT/ROLLBACK.
    // node:sqlite khong co API "kill -9 chinh minh" an toan trong 1 process test, nen ta
    // mo phong hieu ung tuong duong: dong handle ma khong finalize transaction dang mo.
    // SQLite (ca qua rollback journal lan WAL) dam bao: neu khong co COMMIT, lan mo lai
    // sau se tu dong ROLLBACK transaction do - day chinh la thuoc tinh can kiem chung.
    closeDatabase()

    const reopened = openDatabase(dbPath)
    const allEmployees = await reopened.select().from(employees).all()
    expect(allEmployees).toHaveLength(1)
    expect(allEmployees.some((e) => e.employee_code === 'NV999')).toBe(false)
    expect(allEmployees[0].employee_code).toBe('NV001')

    expect(checkIntegrity(dbPath)).toBe(true)
  })

  it('du lieu da COMMIT khong mat du file .db chinh chua duoc checkpoint (WAL)', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)

    await db
      .insert(employees)
      .values({ employee_code: 'NV002', full_name: 'Đã commit', hired_date: '2026-01-01' })
      .run()

    // Du lieu nam trong file -wal (chua checkpoint vao .db chinh) vi journal_mode = WAL.
    // "Crash" o day la dong handle dot ngot ma khong PRAGMA wal_checkpoint truoc -
    // file -wal van con nguyen tren dia, mo phong dung tinh huong mat dien/crash that.
    expect(existsSync(`${dbPath}-wal`)).toBe(true)
    closeDatabase()

    // Mo lai: SQLite tu doc va replay WAL truoc khi cho truy van, nen du lieu da commit
    // phai con nguyen du chua tung duoc checkpoint tuong minh.
    const reopened = openDatabase(dbPath)
    const allEmployees = await reopened.select().from(employees).all()
    expect(allEmployees.some((e) => e.employee_code === 'NV002')).toBe(true)
    expect(checkIntegrity(dbPath)).toBe(true)
  })

  it('du lieu con trong WAL (chua checkpoint) van duoc dua day du vao ban sao luu', async () => {
    const dbPath = join(workDir, 'chamcong.db')
    const backupsDir = join(workDir, 'backups')
    const db = openDatabase(dbPath)
    runMigrations(getRawSqlite())
    await runSeedIfEmpty(db, workDir)

    // Ghi va COMMIT (tu dong, khong BEGIN tay) nhung chua co checkpoint tuong minh -
    // du lieu nay con nam trong file -wal, chua vao lai file .db chinh.
    await db
      .insert(employees)
      .values({ employee_code: 'NV001', full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
      .run()
    expect(existsSync(`${dbPath}-wal`)).toBe(true)

    // createBackup() dung sqlite.backup() (Online Backup API) tren chinh connection
    // dang mo cua app - API nay tu dong gop ca noi dung WAL chua checkpoint vao ban sao luu.
    const backupResult = await createBackup(dbPath, backupsDir, 'MANUAL')
    closeDatabase()

    const restoreTargetPath = join(workDir, 'restored.db')
    const restoreResult = await restoreBackup(backupResult.filePath, restoreTargetPath)
    expect(restoreResult.ok).toBe(true)
    expect(checkIntegrity(restoreTargetPath)).toBe(true)

    const verifyDb = new DatabaseSync(restoreTargetPath, { readOnly: true })
    try {
      const rows = verifyDb.prepare('SELECT employee_code FROM employees').all() as Array<{ employee_code: string }>
      expect(rows.map((r) => r.employee_code)).toEqual(['NV001'])
    } finally {
      verifyDb.close()
    }
  })
})
