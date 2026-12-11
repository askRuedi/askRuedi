import { renderToString } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ThemeProvider } from "@/components/theme-provider"
import { ProfileMenu } from "./ProfileMenu"
import { Appearance, SettingsPage } from "./SettingsPage"

/** The colour mode is kept in the browser's storage; this stands in for it. */
function storedTheme(theme: string | null) {
  vi.stubGlobal("localStorage", { getItem: () => theme, setItem: () => {} })
}

function appearance() {
  return renderToString(
    <ThemeProvider>
      <Appearance />
    </ThemeProvider>
  )
}

/** The radio with the given label, as it was rendered. */
function radio(html: string, label: string) {
  const match = html.match(
    new RegExp(`<[^>]*role="radio"[^>]*aria-label="${label}"[^>]*>`)
  )
  expect(match, `a radio labelled ${label}`).not.toBeNull()
  return match![0]
}

afterEach(() => vi.unstubAllGlobals())

describe("the appearance setting", () => {
  it("offers light, dark and system, with the stored one chosen", () => {
    storedTheme("dark")
    const html = appearance()
    expect(radio(html, "Light")).toContain('aria-checked="false"')
    expect(radio(html, "Dark")).toContain('aria-checked="true"')
    expect(radio(html, "System")).toContain('aria-checked="false"')
  })

  it("follows the system when nothing is stored", () => {
    storedTheme(null)
    expect(radio(appearance(), "System")).toContain('aria-checked="true"')
  })
})

describe("the settings page", () => {
  const page = (section: "appearance" | "storage") => {
    storedTheme(null)
    return renderToString(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/settings"]}>
          <ThemeProvider>
            <SettingsPage section={section} />
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )
  }

  it("has a pane with the personal and the application settings", () => {
    const html = page("appearance")
    expect(html).toMatch(/<nav aria-label="Settings"/)
    expect(html).toMatch(/aria-current="page"[^>]*href="\/settings"/)
    expect(html).toContain('href="/settings/storage"')
    expect(html).toContain("Personal")
    expect(html).toContain("Application")
    expect(html).toMatch(/<h1[^>]*>Appearance<\/h1>/)
    expect(radio(html, "System")).toContain('aria-checked="true"')
  })

  it("shows file storage as the deployment's own, with nothing to save", () => {
    const html = page("storage")
    expect(html).toMatch(/<h1[^>]*>File storage<\/h1>/)
    expect(html).toContain("set where askRuedi is deployed, not here")
    expect(html).not.toMatch(/Save settings/)
  })
})

describe("the profile menu", () => {
  it("is a button named Profile that opens a menu", () => {
    const html = renderToString(
      <MemoryRouter>
        <ProfileMenu />
      </MemoryRouter>
    )
    expect(html).toMatch(/<button[^>]*aria-label="Profile"/)
    expect(html).toMatch(/<button[^>]*aria-haspopup="menu"/)
  })
})
