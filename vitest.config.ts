import { defineConfig, type Plugin } from 'vitest/config'
import { resolve } from 'node:path'

/**
 * Vite/Vitest xac dinh built-in module bang node:module.builtinModules, danh sach
 * nay CHUA co "sqlite" (module con qua moi, xem https://github.com/nodejs/node/issues
 * ve viec no khong duoc liet vao builtinModules du da dung duoc qua require()).
 * Vi vay Vite co resolve "node:sqlite" nhu 1 package npm thuong va that bai.
 * Plugin nho nay chan rieng specifier "node:sqlite" o buoc resolveId, tra ve
 * { id: 'node:sqlite', external: true } de Vite/esbuild bo qua, giao lai cho
 * Node runtime tu require() binh thuong (cach duy nhat built-in nay hoat dong).
 */
function nodeSqliteExternalPlugin(): Plugin {
  return {
    name: 'external-node-sqlite',
    enforce: 'pre',
    resolveId(id) {
      if (id === 'node:sqlite') {
        return { id: 'node:sqlite', external: true }
      }
      return null
    }
  }
}

export default defineConfig({
  plugins: [nodeSqliteExternalPlugin()],
  resolve: {
    alias: {
      '@main': resolve(__dirname, 'src/main'),
      '@shared': resolve(__dirname, 'src/shared')
    }
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts']
  }
})
