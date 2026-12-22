import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: {
    fs: {
      deny: [
        '**/.env*',
        '**/.git/**',
        '**/private/**',
        '**/photos/**',
        '**/.cache/**',
        '**/*.pem',
        '**/*.key',
      ],
    },
  },
  build: {
    assetsInlineLimit: 100000,
    target: 'es2020',
    modulePreload: false,
    chunkSizeWarningLimit: 720,
  },
})
