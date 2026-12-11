import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Thu muc du lieu mac dinh: Documents\ChamCongTinhLuong\data
 * Duoc luu ngoai thu muc cai dat de go/cap nhat phan mem khong lam mat du lieu.
 * Duong dan nay duoc ghi vao 1 file config nho o userData (noi Electron luon
 * co quyen ghi on dinh) de nguoi dung co the doi noi luu du lieu trong Cai dat.
 */

interface LocationConfig {
  dataDir: string
}

function getLocationConfigPath(): string {
  return join(app.getPath('userData'), 'location.json')
}

function getDefaultDataDir(): string {
  return join(app.getPath('documents'), 'ChamCongTinhLuong', 'data')
}

export function resolveDataDir(): string {
  const configPath = getLocationConfigPath()
  if (existsSync(configPath)) {
    try {
      const config = JSON.parse(readFileSync(configPath, 'utf-8')) as LocationConfig
      if (config.dataDir && existsSync(config.dataDir)) {
        return config.dataDir
      }
    } catch {
      // config hong, roi ve mac dinh
    }
  }
  const defaultDir = getDefaultDataDir()
  mkdirSync(defaultDir, { recursive: true })
  return defaultDir
}

export function setDataDir(newDir: string): void {
  mkdirSync(newDir, { recursive: true })
  writeFileSync(getLocationConfigPath(), JSON.stringify({ dataDir: newDir } satisfies LocationConfig))
}

export function getDbFilePath(dataDir: string): string {
  return join(dataDir, 'chamcong.db')
}

export function getBackupsDir(dataDir: string): string {
  const dir = join(dataDir, 'backups')
  mkdirSync(dir, { recursive: true })
  return dir
}

export function getTemplatesDir(dataDir: string): string {
  const dir = join(dataDir, 'templates')
  mkdirSync(dir, { recursive: true })
  return dir
}

export function getContractsDir(dataDir: string): string {
  const dir = join(dataDir, 'contracts')
  mkdirSync(dir, { recursive: true })
  return dir
}
