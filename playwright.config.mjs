import { defineConfig, devices } from '@playwright/test'

const port = 4173
const base = 'http://127.0.0.1:' + port + '/idle-rpg/'
const launchOptions = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  use: { baseURL: base, launchOptions },
  projects: [
    { name: '桌面', use: { ...devices['Desktop Chrome'], channel: 'chromium' } },
    { name: '手机竖屏', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } }
  ],
  webServer: {
    command: 'npm run build && node scripts/serve.mjs',
    env: { PORT: String(port), GAME_BASE: '/idle-rpg/' },
    url: base,
    timeout: 25000
  }
})
