import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { autoUpdater } from 'electron-updater'
import { resolveDataDir, getDbFilePath, getBackupsDir } from './db/paths'
import { openDatabase, getRawSqlite, checkIntegrity, closeDatabase } from './db/client'
import { runMigrations, snapshotDbFile } from './db/migrate'
import { runSeedIfEmpty } from './seed/index'
import {
  cleanupStaleTempFiles,
  createBackup,
  pruneAutoDailyBackups,
  listBackupFiles,
  copyToSecondaryLocation
} from './backup/backupService'
import { statSync } from 'node:fs'
import { registerIpcHandlers } from './ipc/registerHandlers'
import { getAppSettings } from './modules/appSettingsService'
import { getDb } from './db/client'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false // sandbox: false vi preload can dung module Node gian tiep qua IPC; khong bat tat ca Node API cho renderer
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/**
 * Khoi dong du lieu: xac dinh thu muc, kiem tra toan ven, mo DB, chay migration,
 * nap seed neu trong, don dep file backup tam con sot, tao 1 ban sao luu "lan dau
 * mo trong ngay" neu chua co (muc 4.2).
 */
async function bootstrapDatabase(): Promise<void> {
  const dataDir = resolveDataDir()
  const dbFilePath = getDbFilePath(dataDir)
  const backupsDir = getBackupsDir(dataDir)

  cleanupStaleTempFiles(backupsDir)

  if (existsSync(dbFilePath)) {
    const ok = checkIntegrity(dbFilePath)
    if (!ok) {
      // Khong mo du lieu hong. UI se duoc dua den man hinh khoi phuc (xem IPC 'app:getStatus').
      ;(global as Record<string, unknown>).__dbCorrupted = true
      return
    }
    snapshotDbFile(dbFilePath)
  }

  const db = openDatabase(dbFilePath)
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, dataDir)

  await maybeRunDailyBackup(dbFilePath, backupsDir)
}

async function maybeRunDailyBackup(dbFilePath: string, backupsDir: string): Promise<void> {
  const existing = listBackupFiles(backupsDir)
  const today = new Date().toISOString().slice(0, 10)
  const hasToday = existing.some((f) => f.includes(today))
  if (!hasToday) {
    const result = await createBackup(dbFilePath, backupsDir, 'AUTO_DAILY')
    const records = listBackupFiles(backupsDir).map((filePath) => ({
      filePath,
      createdAt: statSync(filePath).birthtime
    }))
    pruneAutoDailyBackups(records.filter((r) => r.filePath !== result.filePath || true))
    await copyBackupToSecondaryIfConfigured(result.filePath)
  }
}

/** Neu admin da cau hinh thu muc sao luu phu (vd o dia ngoai/dam may dong bo), chep them 1 ban qua do. */
async function copyBackupToSecondaryIfConfigured(backupFilePath: string): Promise<void> {
  try {
    const settings = await getAppSettings(getDb())
    if (settings?.backup_dir_secondary) {
      copyToSecondaryLocation(backupFilePath, settings.backup_dir_secondary)
    }
  } catch {
    // khong de loi o buoc phu nay lam gian doan khoi dong app
  }
}

/**
 * Kiem tra ban cap nhat moi tren GitHub Releases, tai ngam ve neu co, roi hoi
 * nguoi dung xac nhan truoc khi khoi dong lai de cai (khong tu cai am tham -
 * tranh gian doan khi dang nhap lieu dang do). Bo qua hoan toan khi chay o che
 * do dev (app.isPackaged = false) vi autoUpdater doi hoi ban da dong goi That.
 */
function setupAutoUpdater(): void {
  if (!app.isPackaged) return

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = false

  autoUpdater.on('update-downloaded', () => {
    dialog
      .showMessageBox({
        type: 'info',
        title: 'Co ban cap nhat moi',
        message: 'Da tai xong ban cap nhat moi. Khoi dong lai de cai dat ngay bay gio?',
        buttons: ['Khoi dong lai ngay', 'De sau'],
        defaultId: 0,
        cancelId: 1
      })
      .then((result) => {
        if (result.response === 0) {
          autoUpdater.quitAndInstall()
        }
      })
  })

  autoUpdater.on('error', (err) => {
    console.error('Loi kiem tra cap nhat:', err)
  })

  autoUpdater.checkForUpdates().catch((err) => {
    console.error('Loi kiem tra cap nhat:', err)
  })
}

app.whenReady().then(async () => {
  await bootstrapDatabase()
  registerIpcHandlers(ipcMain)
  createWindow()
  setupAutoUpdater()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', async (event) => {
  event.preventDefault()
  try {
    const dataDir = resolveDataDir()
    const dbFilePath = getDbFilePath(dataDir)
    const backupsDir = getBackupsDir(dataDir)
    if (existsSync(dbFilePath)) {
      const result = await createBackup(dbFilePath, backupsDir, 'AUTO_CLOSE')
      await copyBackupToSecondaryIfConfigured(result.filePath)
    }
  } finally {
    closeDatabase()
    app.exit(0)
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
