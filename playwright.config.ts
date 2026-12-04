import { defineConfig } from '@playwright/test'

const externalUrl = process.env.SIMULATOR_BASE_URL
const baseURL = externalUrl || 'http://127.0.0.1:5174'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL, viewport: { width: 1440, height: 900 } },
  webServer: externalUrl ? undefined : {
    command: 'pnpm exec vite --host 127.0.0.1 --port 5174 --strictPort',
    url: baseURL,
    timeout: 15_000,
  },
})
