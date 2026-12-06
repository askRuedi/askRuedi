import { defineConfig } from "@playwright/test"

// The browser test runs against the packaged application (build it first with
// `./gradlew :backend:build`), started here on a fresh SQLite file.
const port = Number(process.env.RUEDI_E2E_PORT ?? 18085)
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  reporter: "list",
  // The specs share one application and one database, and the first expects to find it
  // empty: they run one after the other, in the order of their file names.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node e2e/start-app.mjs",
    env: { RUEDI_E2E_PORT: String(port) },
    url: `${baseURL}/q/health/ready`,
    // Never test against whatever happens to be running: the database must be empty.
    reuseExistingServer: false,
    timeout: 60_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
})
