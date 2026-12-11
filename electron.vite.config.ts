import { resolve } from 'node:path'
import { cpSync, existsSync, readFileSync } from 'node:fs'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf-8'))

/**
 * drizzle-kit chi sinh file SQL migration vao src/main/db/migrations, day la
 * static asset (khong phai source TS) nen Vite khong tu dong bundle/copy.
 * Phai tu chep sang out/main/db/migrations sau khi build de runMigrations()
 * (dung join(__dirname, 'migrations')) tim thay dung file luc app da dong goi.
 */
function copyMigrationsPlugin(): Plugin {
  return {
    name: 'copy-migrations',
    closeBundle() {
      // Sau khi electron-vite bundle toan bo main process thanh 1 file out/main/index.js,
      // __dirname cua moi module (ke ca migrate.ts) deu tro ve out/main/ - khong con giu
      // cau truc thu muc con nhu luc nguon (src/main/db/migrations). Vi vay dich copy
      // phai la out/main/migrations (sat canh index.js), khop voi join(__dirname, 'migrations').
      const src = resolve('src/main/db/migrations')
      const dest = resolve('out/main/migrations')
      if (existsSync(src)) {
        cpSync(src, dest, { recursive: true })
      }
    }
  }
}

export default defineConfig({
  main: {
    // Khong externalize goi production nao: electron-builder dong goi node_modules
    // qua 1 dependency-walker rieng, va no bi loi khong nhat quan voi cac goi duoc
    // npm hoist sau (da gap voi archiver-utils, roi call-bind-apply-helpers qua
    // exceljs) - "Cannot find module ..." luc chay ban da cai dat du code dung.
    // Bundle toan bo production deps thang vao out/main/index.js de khong con
    // phu thuoc node_modules that luc runtime. Khong co native module (.node) nao
    // trong dependencies nen bundle toan bo la an toan.
    plugins: [externalizeDepsPlugin({ exclude: Object.keys(pkg.dependencies) }), copyMigrationsPlugin()],
    resolve: {
      alias: {
        '@main': resolve('src/main'),
        '@shared': resolve('src/shared'),
        // unzipper (qua exceljs) co 1 nhanh code lazy-require '@aws-sdk/client-s3'
        // ma du an khong dung toi va khong cai dat. Rollup hoist require() do len
        // scope module khi bundle (CJS->ESM interop) nen no chay ngay luc khoi
        // dong app du khong bao gio duoc goi toi - thay bang stub de bundle duoc.
        '@aws-sdk/client-s3': resolve('src/main/stubs/aws-sdk-client-s3-stub.ts')
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@preload': resolve('src/preload'),
        '@shared': resolve('src/shared')
      }
    }
  },
  renderer: {
    root: 'src/renderer',
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
        '@shared': resolve('src/shared')
      }
    },
    plugins: [react()]
  }
})
