import { resolve } from 'node:path'
import { cpSync, existsSync } from 'node:fs'
import { defineConfig, externalizeDepsPlugin, type Plugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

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
    plugins: [externalizeDepsPlugin(), copyMigrationsPlugin()],
    resolve: {
      alias: {
        '@main': resolve('src/main'),
        '@shared': resolve('src/shared')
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
