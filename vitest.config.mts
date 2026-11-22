import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

// Unit tests target the pure src/shared layer (no Electron/Node/DOM), so a plain
// node environment is enough. The @shared alias mirrors tsconfig.web.json.
export default defineConfig({
  resolve: {
    alias: { '@shared': resolve(__dirname, 'src/shared') }
  },
  test: {
    environment: 'node',
    include: ['src/shared/__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/shared/**/*.ts'],
      exclude: ['src/shared/__tests__/**', 'src/shared/types.ts', 'src/shared/api.ts']
    }
  }
})
