import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

// `npm run dev` on its own proxies the API to a running ruedi; RUEDI_URL says where it is.
// (Under `quarkus dev` it is the other way round: Quarkus serves and proxies the UI to Vite.)
const backend = process.env.RUEDI_URL ?? "http://localhost:8844"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    proxy: { "/api": backend, "/mcp": backend, "/q": backend },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // `npm test -- --coverage` writes coverage/lcov.info, for Sonar.
    coverage: { include: ["src/**"], reporter: ["text-summary", "lcovonly"] },
  },
})
