import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  test: {
    globals: true,
    include: ['src/**/__tests__/**/*.test.ts', 'server/__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/game/**', 'src/core/**', 'src/bot/**', 'src/utils/**'],
      exclude: ['src/**/__tests__/**'],
    },
  },
})
