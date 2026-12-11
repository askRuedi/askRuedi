// Makes the icon library the application ships from a Devicon release (https://github.com/devicons/devicon, MIT):
// one unchanged SVG per brand and an index of them, in backend/src/main/resources/icons/devicon/.
//   npm pack devicon@2.18.0 && tar xzf devicon-2.18.0.tgz
//   node backend/scripts/devicon-icons.mjs package 2.18.0
// A brand's picture is its `original`, else its `plain`, else its `line` drawing; never a wordmark.
// Brands that only have wordmarks are left out. The app shows a logo on a white tile, so every
// drawing of a release is looked at on white once (rendered, not read): VARIANT names the brands
// whose first choice cannot be seen there and another can, UNSEEN those with no drawing that can. A key is never renamed or dropped by a later run
// without a mapping: technologies refer to icons by key.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"

const [source, version] = process.argv.slice(2)
if (!source || !version) {
  console.error("usage: node devicon-icons.mjs <unpacked devicon package> <version>")
  process.exit(2)
}
const target = resolve(import.meta.dirname, "../src/main/resources/icons/devicon")
rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })

// Checked for 2.18.0: `original` is white on white, tiny beside invisible lettering, or does not decode.
const VARIANT = { githubcopilot: "plain", grpc: "plain", linear: "plain", stenciljs: "plain" }
// Checked for 2.18.0: white drawings only.
const UNSEEN = ["datatables", "icinga", "railway", "terramate"]

const icons = []
for (const brand of JSON.parse(readFileSync(join(source, "devicon.json"), "utf8"))) {
  const variant = VARIANT[brand.name] ?? ["original", "plain", "line"].find((v) => brand.versions.svg.includes(v))
  if (!variant || UNSEEN.includes(brand.name) || !/^[a-z0-9][a-z0-9-]*$/.test(brand.name)) continue
  const svg = readFileSync(join(source, "icons", brand.name, `${brand.name}-${variant}.svg`), "utf8")
  // Trusted, but checked all the same: nothing that runs or loads.
  if (/<script|<foreignObject|\son\w+\s*=|href\s*=\s*["'](?!#|data:image\/png)/i.test(svg)) {
    console.warn(`left out ${brand.name}: its drawing has a script, a handler or an outside reference`)
    continue
  }
  copyFileSync(join(source, "icons", brand.name, `${brand.name}-${variant}.svg`), join(target, `${brand.name}.svg`))
  icons.push({ key: brand.name, variant, terms: [...new Set([...brand.altnames, ...brand.tags])] })
}
icons.sort((a, b) => a.key.localeCompare(b.key))
writeFileSync(join(target, "index.json"), JSON.stringify({ provider: "devicon", version, icons }, null, 1) + "\n")
copyFileSync(join(source, "LICENSE"), join(target, "LICENSE"))
console.log(`${icons.length} icons of devicon ${version}`)
