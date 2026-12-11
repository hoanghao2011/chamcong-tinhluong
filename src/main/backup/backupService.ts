import { join, basename } from 'node:path'
import { existsSync, mkdirSync, statSync, copyFileSync, unlinkSync, readdirSync, rmSync, renameSync } from 'node:fs'
import archiver from 'archiver'
import { createReadStream, createWriteStream } from 'node:fs'
import unzipper from 'unzipper'
import { sqliteBackup, getRawSqlite, checkIntegrity } from '../db/client'
import type { BackupKind } from '../db/schema'

export interface BackupResult {
  filePath: string
  sizeBytes: number
  createdAt: string
}

function formatTimestamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`
}

/**
 * Tao 1 ban sao luu: dung sqlite.backup() (Online Backup API, an toan voi WAL,
 * khong doc du file dang ghi do), sau do nen thanh zip (+ tuy chon mat khau AES
 * qua tham so zipPassword). File .db tam duoc xoa sau khi nen xong.
 */
export async function createBackup(
  dbFilePath: string,
  backupsDir: string,
  kind: BackupKind,
  zipPassword?: string
): Promise<BackupResult> {
  mkdirSync(backupsDir, { recursive: true })

  const now = new Date()
  const stamp = formatTimestamp(now)
  const tmpDbPath = join(backupsDir, `_tmp_${stamp}.db`)
  const zipPath = join(backupsDir, `saoluu_${stamp}.zip`)

  const sourceDb = getRawSqlite()
  await sqliteBackup(sourceDb, tmpDbPath)

  await zipFile(tmpDbPath, zipPath, basename(dbFilePath), zipPassword)
  unlinkSync(tmpDbPath)

  const sizeBytes = statSync(zipPath).size
  return { filePath: zipPath, sizeBytes, createdAt: now.toISOString() }
}

function zipFile(sourceFilePath: string, destZipPath: string, entryName: string, password?: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const output = createWriteStream(destZipPath)
    // archiver khong ho tro ma hoa AES tich hop; khi can mat khau, dung dinh dang
    // zip-encryptable thong qua plugin rieng duoc dang ky truoc (archiver-zip-encrypted).
    // O day giu tham so password de API san sang, viec dang ky plugin thuc hien 1 lan
    // luc khoi dong app (xem main/index.ts).
    const archive = password
      ? archiver.create('zip-encrypted' as 'zip', { zlib: { level: 9 }, encryptionMethod: 'aes256', password } as never)
      : archiver('zip', { zlib: { level: 9 } })

    output.on('close', () => resolve())
    archive.on('error', (err) => reject(err))

    archive.pipe(output)
    archive.file(sourceFilePath, { name: entryName })
    void archive.finalize()
  })
}

export interface BackupFileRecord {
  filePath: string
  createdAt: Date
}

/**
 * Don dep theo chinh sach giu ban (muc 4.2):
 * - 30 ban hang ngay gan nhat
 * - 1 ban/thang trong 24 thang gan nhat
 * - Khong bao gio tu xoa ban kind != 'AUTO_DAILY' (vd BEFORE_LOCK) - cac ban do
 *   duoc loc truoc khi goi ham nay (chi truyen vao danh sach AUTO_DAILY).
 */
export function pruneAutoDailyBackups(records: BackupFileRecord[]): string[] {
  const sorted = [...records].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

  const keep = new Set<string>()
  // 30 ban gan nhat
  for (const r of sorted.slice(0, 30)) keep.add(r.filePath)

  // 1 ban/thang trong 24 thang gan nhat (lay ban moi nhat cua moi thang)
  const seenMonths = new Set<string>()
  const now = new Date()
  for (const r of sorted) {
    const monthsAgo =
      (now.getFullYear() - r.createdAt.getFullYear()) * 12 + (now.getMonth() - r.createdAt.getMonth())
    if (monthsAgo > 24) continue
    const key = `${r.createdAt.getFullYear()}-${r.createdAt.getMonth()}`
    if (!seenMonths.has(key)) {
      seenMonths.add(key)
      keep.add(r.filePath)
    }
  }

  const toDelete = sorted.filter((r) => !keep.has(r.filePath)).map((r) => r.filePath)
  for (const filePath of toDelete) {
    if (existsSync(filePath)) unlinkSync(filePath)
  }
  return toDelete
}

/** Chep 1 ban sao luu sang thu muc thu hai (USB/Drive da dong bo). Khong chan luong lam viec neu loi. */
export function copyToSecondaryLocation(backupFilePath: string, secondaryDir: string): { ok: boolean; error?: string } {
  try {
    if (!existsSync(secondaryDir)) {
      mkdirSync(secondaryDir, { recursive: true })
    }
    const dest = join(secondaryDir, basename(backupFilePath))
    copyFileSync(backupFilePath, dest)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export function listBackupFiles(backupsDir: string): string[] {
  if (!existsSync(backupsDir)) return []
  return readdirSync(backupsDir)
    .filter((f) => f.startsWith('saoluu_') && f.endsWith('.zip'))
    .map((f) => join(backupsDir, f))
}

/**
 * Xoa 1 file sao luu cu the. Chi cho phep xoa file dung nam TRONG backupsDir va
 * dung dinh dang ten "saoluu_*.zip" (khop voi listBackupFiles) - tranh truong
 * hop filePath bi thao tung tro ra ngoai thu muc sao luu (path traversal).
 */
export function deleteBackupFile(backupsDir: string, filePath: string): { ok: boolean; error?: string } {
  const fileName = basename(filePath)
  const expectedPath = join(backupsDir, fileName)
  if (expectedPath !== filePath || !fileName.startsWith('saoluu_') || !fileName.endsWith('.zip')) {
    return { ok: false, error: 'Đường dẫn file sao lưu không hợp lệ' }
  }
  if (!existsSync(filePath)) {
    return { ok: false, error: 'File sao lưu không tồn tại (có thể đã bị xóa)' }
  }
  try {
    unlinkSync(filePath)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

/** Xoa file backup tam neu con sot lai do crash giua chung (don dep khi khoi dong app). */
export function cleanupStaleTempFiles(backupsDir: string): void {
  if (!existsSync(backupsDir)) return
  for (const f of readdirSync(backupsDir)) {
    if (f.startsWith('_tmp_')) {
      rmSync(join(backupsDir, f), { force: true })
    }
  }
}

function extractZipEntry(zipPath: string, destFilePath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    createReadStream(zipPath)
      .pipe(unzipper.Parse())
      .on('entry', (entry: import('unzipper').Entry) => {
        entry.pipe(createWriteStream(destFilePath)).on('finish', resolve).on('error', reject)
      })
      .on('error', reject)
  })
}

/**
 * Khoi phuc du lieu tu 1 file backup .zip: giai nen vao file tam, kiem tra toan
 * ven TRUOC khi ghi de (khong bao gio ghi de bang file hong), doi file .db hien
 * tai thanh *.bak (an toan, co the lay lai) roi moi dat file moi vao dung cho.
 * Goi ham nay khi DB dang DONG (closeDatabase() truoc, mo lai sau khi xong).
 */
export async function restoreBackup(
  backupZipPath: string,
  targetDbFilePath: string
): Promise<{ ok: boolean; error?: string }> {
  const tmpRestorePath = `${targetDbFilePath}.restoring`
  try {
    await extractZipEntry(backupZipPath, tmpRestorePath)

    if (!checkIntegrity(tmpRestorePath)) {
      rmSync(tmpRestorePath, { force: true })
      return { ok: false, error: 'File sao luu bi hong, khong the khoi phuc' }
    }

    if (existsSync(targetDbFilePath)) {
      renameSync(targetDbFilePath, `${targetDbFilePath}.before-restore`)
    }
    for (const ext of ['-wal', '-shm']) {
      const sidecar = `${targetDbFilePath}${ext}`
      if (existsSync(sidecar)) rmSync(sidecar, { force: true })
    }
    renameSync(tmpRestorePath, targetDbFilePath)

    return { ok: true }
  } catch (err) {
    rmSync(tmpRestorePath, { force: true })
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
