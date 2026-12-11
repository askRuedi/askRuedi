// Starts the packaged application for the browser test, on an empty SQLite file in a
// temporary folder that is removed when the application stops. The showcase is off, so the
// install stays empty.
import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const jar = resolve(
  import.meta.dirname,
  "../../backend/build/quarkus-app/quarkus-run.jar"
)
if (!existsSync(jar)) {
  console.error(
    `${jar} is missing. Build the application first: ./gradlew :backend:build`
  )
  process.exit(1)
}

const data = mkdtempSync(join(tmpdir(), "ruedi-e2e-"))
const java = process.env.JAVA_HOME
  ? join(process.env.JAVA_HOME, "bin", "java")
  : "java"
const app = spawn(java, ["-jar", jar], {
  stdio: "inherit",
  env: {
    ...process.env,
    RUEDI_HTTP_HOST: "127.0.0.1",
    RUEDI_HTTP_PORT: process.env.RUEDI_E2E_PORT ?? "18085",
    RUEDI_DB_KIND: "sqlite",
    RUEDI_DB_PATH: join(data, "ruedi.db"),
    RUEDI_STORAGE_LOCAL_ROOT: join(data, "files"),
    RUEDI_SHOWCASE_ENABLED: "false",
  },
})

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => app.kill(signal))
}
app.on("error", (error) => {
  console.error(`Could not start ${java}: ${error.message}`)
  rmSync(data, { recursive: true, force: true })
  process.exit(1)
})
app.on("exit", (code) => {
  rmSync(data, { recursive: true, force: true })
  process.exit(code ?? 0)
})
