import { describe, expect, it } from "vitest"

import { copyText, referenceOf } from "./reference"

describe("copying a reference for an agent", () => {
  it("names the kind, the name, the id and the workspace", () => {
    expect(
      referenceOf({ type: "element", kind: "container", id: "c1", label: "Web App" }, "acme")
    ).toBe('container "Web App" id=c1 workspace=acme')
    expect(referenceOf({ type: "group", id: "g1", label: "Big Bank" }, "acme")).toBe(
      'group "Big Bank" id=g1 workspace=acme'
    )
  })

  it("fails when there is no clipboard, or it refuses", async () => {
    await expect(copyText(undefined, "x")).rejects.toThrow()
    const refusing = { writeText: () => Promise.reject(new Error("denied")) }
    await expect(copyText(refusing, "x")).rejects.toThrow("denied")
  })

  it("succeeds when the clipboard takes the text", async () => {
    const written: string[] = []
    const clipboard = {
      writeText: (text: string) => {
        written.push(text)
        return Promise.resolve()
      },
    }
    await expect(copyText(clipboard, "x")).resolves.toBeUndefined()
    expect(written).toEqual(["x"])
  })
})
