import { describe, expect, it, vi } from "vitest"

import { onEnterOrSpace } from "./utils"

describe("a key handler for Enter and Space", () => {
  it.each(["Enter", " "])(
    "runs on %j and keeps the page from scrolling",
    (key) => {
      const run = vi.fn()
      const preventDefault = vi.fn()
      onEnterOrSpace(run)({ key, preventDefault })
      expect(run).toHaveBeenCalledOnce()
      expect(preventDefault).toHaveBeenCalledOnce()
    }
  )

  it("leaves other keys alone", () => {
    const run = vi.fn()
    const preventDefault = vi.fn()
    onEnterOrSpace(run)({ key: "a", preventDefault })
    expect(run).not.toHaveBeenCalled()
    expect(preventDefault).not.toHaveBeenCalled()
  })
})
