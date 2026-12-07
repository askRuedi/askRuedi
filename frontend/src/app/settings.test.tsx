import { renderToString } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ThemeProvider } from "@/components/theme-provider"
import { ProfileMenu } from "./ProfileMenu"
import { Appearance } from "./SettingsDialog"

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
