# Handover — WP4 Technology icons, starter catalogue and file storage

Refs #17 (https://github.com/askRuedi/askRuedi/issues/17). The issue is open; this work
package does not close it.

On `feat/technology-management`, pull request #21, which now carries WP1 to WP4. The branch
was rebased onto `master` (after the brand colour work) and pushed with force: it has no
merge commit, and the renumbering of WP1's migrations that the earlier merge of `master` had
made is part of WP1's commit. Screenshots are in `screenshots-wp4/`.

## 0. Changed after the owner's review

This file was written before the review; where it disagrees with this section, this section is right.

- **No settings page and no file storage screen.** The colour mode is in the settings dialog, as
  on `master`. `/api/admin/storage`, `StorageInfo`, `StoredFiles` and the page are removed. File
  storage is configured by environment or yml and logged at startup; nothing in the app shows it.
- **Logos checked on a white tile.** Four brands use their `plain` drawing because `original`
  cannot be seen (gRPC, GitHub Copilot, Linear, Stencil); four with only white drawings are left
  out (datatables, icinga, railway, terramate). 648 logos ship. The lists are in
  `backend/scripts/devicon-icons.mjs`.
- **"+ Technology"** shows its choices inside its popover; the picker scrolls its choices into view.
- **Icons are named in words** in the form, the picker and the merge dialog, not by reference.
- **`text-link`**: the brand blue as text, lighter in dark mode; native controls follow the colour mode.
- **The showcase has a catalogue made on purpose**: twelve starters and ten entries of Acme's own,
  each with a category, a lifecycle and a radar recommendation; JDBC is deprecated and in use.
- **Known and not fixed here:** the main app's form dropdowns are native selects, and Lifecycle
  and Radar lay a pill over one, which indents the options. Replacing hand-made controls with the
  UI library's components is a task of its own.

## 1. What is implemented

**One search for technologies, in three parts.** `TechnologySearch` replaces the search box
of WP1's picker and is used in every element and relationship form (Model, Views, create and
edit) and by the catalogue's **+ Technology**. Under one input, in this order and never
mixed:

- **In this workspace**: catalogue entries by name and alias, with logo, category and
  lifecycle. Entries already in the owner's list are not offered again ("Angular is already
  in the list.").
- **Suggested technologies**: starters the workspace does not have yet, each with its logo,
  category and an explicit "+ Add", under the line "Add to your workspace and assign" (in the
  catalogue: "Add to your workspace"). Picking one adds it to the catalogue and, in an
  owner's form, appends it to the list. No second dialog.
- **Create “<text>” from scratch**: the text exactly as typed. Offered unless a technology
  of the workspace has that name or alias; a starter of that name does not prevent it. In an
  owner's form it creates and assigns at once (WP1's behaviour); in the catalogue it opens the
  new technology's form with the name filled in, and nothing exists until that is saved.

Before anything is typed: the workspace's entries, five well-known starters, no create
action. Each part shows six entries and "Show more". Exact name, then prefix, then
substring, by name within each. Ordering, drag and keyboard reordering, numbering, links to
the catalogue and the owner's save semantics are WP1's, unchanged.

**Starters.** 60 technologies in code (`Starters.kt`): languages, frameworks and libraries,
platforms and runtimes, data and storage, protocols and integration, tools. Each has a
stable key, name, category, logo reference, description, website, and where useful aliases
(Postgres, K8s, JS, TS, Golang…) and search keywords. No lifecycle, radar or version. No
table, no CRUD, no admin screen, no seeding: an empty workspace stays empty until someone
adds something.

**Icons.** A technology's icon is a library logo, an uploaded picture, one of WP1's generic
icons, or none. The form has one **Icon** field (tile, kind, Choose/Change icon, Remove
icon) directly under the name; it opens a dialog with two tabs:

- **Library**: all 652 Devicon logos, one search box, a grid of 48 with "Show more",
  selected state by outline, tick and `aria-pressed`, "Selected: …", arrow-key movement.
- **Upload custom**: file input and drop zone for PNG, JPEG, WebP and SVG up to 2 MiB,
  a preview with file name and size, Remove, and an explanation of when it is uploaded.

Cancel, Escape and the close button change nothing. "Use icon" hands a reference to the
form; the technology changes when the form is saved. `TechnologyIcon` draws every icon
everywhere technologies are shown (catalogue, picker, search, tables, radar list, detail
pages, usage, health), fitted whole into its tile, with the name's initial when there is no
icon or the picture fails to load.

**File storage.** A provider-neutral interface with one implementation, a local directory,
default `./ruedi-data`. Configured by environment or yml only, as asked.

**Settings page.** The settings dialog became a page at `/settings` in the layout of the
design: a left pane with **Personal → Appearance** (light / dark / system, per browser, as
before) and **Application → File storage** (read-only: provider, directory as configured,
directory in use, usable or why not, stored and missing files, "Test configuration").

## 2. Decisions

- **The icon stays one string.** `Technology.icon` was already a string holding a generic
  icon's name. It is now a reference in one of three forms: `devicon:<key>`,
  `upload:<asset id>`, or a generic name as before; null is none. One field, no new shape on
  create, update, merge or MCP, and every existing icon stays valid without a data migration.
  The service accepts nothing else: no markup, no address.
- **Devicon 2.18.0, one drawing per brand, vendored.** See section 5.
- **Starters are searched in the browser.** `GET …/starters` answers every starter the
  workspace lacks; the list is small and static, so typing asks the server nothing: no
  debounce, no out-of-order answers. Its query key lies under the catalogue's, so any
  catalogue change refreshes it. The server ranks the same way for `q` and for MCP.
- **When a workspace "has" a starter** (`TechnologyService.represented`), in this order: a
  technology added from it (`starter` column, kept through renames); a technology with its
  name (compared as names always are); exactly one technology with its name as an alias. Two
  technologies sharing that alias settle nothing: the starter stays on offer beside them and
  adding it makes a third, distinctly named entry. A starter's own aliases are not used to
  match workspace names: "Postgres" in the workspace does not hide the PostgreSQL starter.
  (After adding it, WP3's "possible duplicate" suggestion points at the pair.)
- **Adding a starter** takes the workspace lock, looks again, and either answers the existing
  technology untouched (`200`) or inserts one (`201`). Six simultaneous requests give one
  technology and six successful answers.
- **A starter's aliases are copied** to the new technology, so old-style text ("postgres")
  resolves to it.
- **SVG and WebP are converted in the browser; the server takes only PNG and JPEG.** See
  section 6 and Deviations.
- **Upload on "Use icon".** The file is sent when the person confirms the dialog; it belongs
  to the workspace but to no technology until the form is saved. One that is never saved is
  removed after an hour.
- **A storage directory that cannot be used does not stop Ruedi.** It is logged as an error
  and shown on the settings page; uploads answer `503 storage_unavailable`; everything else
  works, library logos included. Ruedi never uses another directory instead. (Refusing to
  start would have broken existing deployments whose working directory is read-only.)
- **File storage is not editable in the app**, by the owner's instruction: environment or
  yml, then restart. The page says so and has no Save button.
- **Settings are a page again.** `/settings` was a redirect to a dialog; it is now the page,
  and `/settings/storage` its second entry. `/settings/mcp` still opens the MCP dialog.

## 3. Contracts

REST, under `/api`:

| Call | Notes |
|---|---|
| `GET /workspaces/{ws}/technologies/starters?q=` | `{ items: Starter[] }`: starters the workspace lacks, ranked for `q`, all in manifest order without |
| `POST /workspaces/{ws}/technologies/starters/{key}` | `201` + the new `Technology`; `200` + the existing one, unchanged; `404` for an unknown key |
| `POST /workspaces/{ws}/technologies/icons` | body: the file's bytes (any `Content-Type`); `201` `UploadedIcon`; `400 validation_failed` on field `file`; `503 storage_unavailable` |
| `GET /workspaces/{ws}/technologies/icons/{id}` | `image/png`; `404` for an icon of another workspace |
| `GET /technology-icons?q=&page=&size=` | `Page<LibraryIcon>` |
| `GET /technology-icons/devicon/{key}.svg` | `image/svg+xml`, from the application |
| `GET /admin/storage`, `POST /admin/storage/test` | `StorageInfo` |

```
Starter      { key, name, category, icon, aliases, keywords, description, website }
LibraryIcon  { icon: "devicon:<key>", name, terms }
UploadedIcon { id, icon: "upload:<id>", mediaType: "image/png", size, width, height }
StorageInfo  { provider, configuredRoot, root, usable, problem, files, missing }
Technology   + starter: string | null   (read-only; ignored on PUT)
```

`Technology.icon` on create, update and merge: validated as in section 2; `400` on field
`icon` otherwise. New problem code: `storage_unavailable` (503).

MCP (43 tools, 3 new): `technology_starter_list` (`workspace`, `q`),
`technology_starter_add` (`workspace`, `starter`), `technology_icon_list` (`q`, `page`,
`size`). `technology_create` and `technology_update` take the same icon references. Files
cannot be uploaded over MCP, and no tool reads files. The guide's Technologies section
describes all of it.

Frontend, reusable: `TechnologySearch`, `IconPicker`, `TechnologyIcon`, `icons.ts`
(`iconSrc`, `iconKind`, `ranked`, `searchSections`, `whyNotUploadable`, `uploadable`),
`useStarters`, `useTechnologyMutations().addStarter`, `api.technologies(ws).starters /
addStarter / uploadIcon`, `api.icons`, `api.storage`, `SettingsPage`.

Authorization: unchanged. Ruedi has no users or permissions; the boundary is the workspace.
Every icon read, upload and assignment is checked against the workspace in the address.
`/admin/storage` is as open as the rest of the API; see Known limitations.

## 4. Storage: interface, configuration, deployment

```kotlin
interface FileStorage {
    fun put(key: String, content: InputStream, mediaType: String)  // whole or not at all; replaces
    fun open(key: String): InputStream?                            // null when absent
    fun exists(key: String): Boolean
    fun delete(key: String)                                        // idempotent
    fun probe()                                                    // write, read, remove; throws IOException
}
```

`LocalFileStorage(root)`: a key is lower-case parts of `[a-z0-9._-]` joined by `/`, each
starting with a letter or digit, so `..`, absolute paths, back-slashes and empty parts cannot
be written; the resolved path must stay under the root; a directory reached through a
symbolic link that leads outside is refused, and a link in place of a file is not a file.
A write goes to a temporary file in the target directory and is moved into place atomically;
a failed write leaves neither a partial nor a temporary file. Keys are made by the server:
`icons/<workspace id>/<asset id>.png`. No module stores a path, and nothing lists or serves
the directory.

Configuration (`docs/configuration.md` has the full text for operators):

| Key | Environment | Default |
|---|---|---|
| `ruedi.storage.provider` | `RUEDI_STORAGE_PROVIDER` | `local` (anything else: storage unusable, said plainly) |
| `ruedi.storage.local.root` | `RUEDI_STORAGE_LOCAL_ROOT` | `./ruedi-data`, relative to the process's working directory |

- The Docker image sets `RUEDI_STORAGE_LOCAL_ROOT=/data/files`: uploads land on the existing
  `/data` volume beside the SQLite file. No change to `docker run` is needed.
- `ruedi-data/` is in `.gitignore`. Tests write to `backend/build/test-files`, browser tests
  to their temporary folder.
- Back up the database and the directory together. Changing the directory with files in it:
  stop, move the whole directory, change the setting, start. The settings page reports files
  that are recorded but not found, which is what a directory changed without its files looks
  like. Nothing is migrated automatically and no setting is saved from the app.
- Several instances need one shared directory.

**Adding an object store later.** Implement `FileStorage` for it, choose it in `Storage` by
`ruedi.storage.provider`, and add its settings under `ruedi.storage.<provider>.*`. Domain
tables, keys, services, REST and the app stay as they are: they only know keys.
`StoredFiles` (how a module reports its files to the storage page) and `probe` already
exist. Nothing for S3 or Azure is built, configured or depended on.

## 5. Icon library, starter manifest and licensing

- **Source**: Devicon (`devicons/devicon`), npm package `devicon@2.18.0`, tarball sha256
  `23b5d0751ccb12bb25ee94911f36c4c8d876f3096b47487a153c5628d49db534`. MIT, Copyright (c)
  2015 konpa; its licence text ships beside the icons, and `THIRD-PARTY-NOTICES.md` has an
  entry.
- **What ships**: one unchanged SVG per brand (`original`, else `plain`, else `line`; never
  a wordmark, no fonts, no CSS): 652 files, 4.4 MB, in
  `backend/src/main/resources/icons/devicon/`, with `index.json` (key, variant, search terms
  from Devicon's `altnames` and `tags`). Five brands that only have wordmarks are left out
  (knockout, less, pyscript, splunk, stata). Full package for comparison: 139 MB.
- **How**: `backend/scripts/devicon-icons.mjs <unpacked package> <version>` regenerates the
  folder. It refuses a drawing with a script, an event handler or an outside reference; none
  of 2.18.0 has one, and `StartersTest` checks every shipped file again.
- **Keys** are Devicon's brand names (`devicon:postgresql`). One tile per brand; variants are
  not separate icons. A later release must keep every key or map it: technologies refer to
  icons by key. A key that disappears shows the initial, not a broken picture.
- **Served** by `GET /api/technology-icons/devicon/{key}.svg` from the classpath, only for
  keys of the index, as `<img>` sources. No CDN, no remote fetch, no tracking.
- **Trademarks**: the licence covers the files, not the marks. Logos identify the technology
  they stand for and nothing more; the notice says so. A logo can be removed from a
  technology or replaced by an upload.
- **Starter icons**: 58 of 60 starters have a Devicon logo. REST and HTTPS have none in
  Devicon and show their initial.
- **Why not Simple Icons**: Devicon covers all required technologies in colour; one library
  is enough.

## 6. Asset lifecycle and security

**Upload pipeline** (`IconImages.normalize`, then `TechnologyIcons.upload`):

1. At most 2 MiB (checked before anything is decoded; the HTTP layer caps the body at 10 MB).
2. The type is read from the first bytes. The request's `Content-Type` and any file name are
   ignored. PNG and JPEG only; everything else is refused, SVG and WebP with a message that
   says to convert them.
3. An animated PNG (`acTL` before `IDAT`) is refused.
4. Width and height are read from the header: at most 4096 × 4096, refused before the picture
   is unpacked (a 4097 × 4097 picture of a few kilobytes is in the tests).
5. The picture is decoded and drawn anew to at most 512 pixels on its longer side, with
   transparency, and written as PNG. Metadata, trailing bytes and format tricks do not
   survive. Decoding happens in memory.
6. The record (`technology_icon`: id, workspace, storage key, media type, size, width,
   height, created) is inserted and the file written last in the same transaction; if either
   fails, neither remains.

**Serving**: `GET …/technologies/icons/{id}` finds the record by id *and* workspace, then
streams the file with `Content-Type: image/png`, `X-Content-Type-Options: nosniff`,
`Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`,
`Content-Disposition: inline`, `Cache-Control: private, max-age=31536000, immutable` (an
upload never changes under its id). Library SVGs get the same headers with
`public, max-age=86400`. Icons are only ever `<img>` sources; no SVG is put into the page.

**Removal** (`TechnologyIcons`):

- A technology that changes or loses its icon, is deleted, or is merged away lets go of its
  upload. After that change is committed, the upload is removed if no technology of the
  workspace still has it. Two technologies may share one upload; it stays until the last lets
  go. A failed or refused change removes nothing.
- An upload that no technology was ever saved with is removed after an hour, by the sweep
  that runs with every upload.
- Removal runs under the workspace lock: check that it is unused, delete the file, delete
  the record. If that fails half way the record remains and the next sweep tries again; a
  technology can never be left pointing at a removed file by this path.
- Deleting a workspace deletes its files (`WorkspaceCleanup`); its records cascade.
- A file missing from the directory (restored database, moved directory) is a `404` for the
  picture and an initial in the app, and is counted on the storage page.

**Export and import**: the repository has no export or import feature (WP1 said so; still
true), so there is nothing to carry assets through. `GET /technologies` carries every icon
reference; an upload's bytes are at its own address. Library references are portable between
installs as they are; `upload:` references are not, and a future export must bundle the
files. Nothing machine-local (no path) is in any response except the storage page's own
directory.

## 7. Files

New, backend: `core/storage/FileStorage.kt` (interface, `LocalFileStorage`),
`core/storage/Storage.kt` (bean, `StoredFiles`, `StorageResource`);
`technology/domain/Starters.kt` (manifest, `ranked`), `IconLibrary.kt`, `IconImages.kt`,
`TechnologyIcons.kt`; `resources/icons/devicon/` (652 SVG, `index.json`, `LICENSE`);
`V202612111000__technology_icons.sql` for sqlite, postgres and mysql;
`scripts/devicon-icons.mjs`; tests `FileStorageTest`, `IconImagesTest`, `StartersTest`,
`TechnologyStartersApiTest`, `TechnologyIconsApiTest`, `StorageUnusableTest`.

Changed, backend: `core/config/RuediConfig.kt` (`storage`), `core/web/Problems.kt` (one
code); `technology/domain/Technology.kt` (`starter`, icon wording),
`TechnologyService.kt` (icon validation, `starters`, `addStarter`, removal after update,
delete and merge), `technology/persistence/TechnologyTable.kt`,
`technology/rest/TechnologyResource.kt`, `technology/mcp/TechnologyTools.kt`;
`build.gradle.kts` (test storage directory), `docker/Dockerfile.jvm`; tests `McpTest`,
`McpModelTest`.

New, frontend: `modules/technology/TechnologySearch.tsx`, `IconPicker.tsx`, `icons.ts`,
`icons.test.tsx`, `search.test.tsx`; `app/SettingsPage.tsx`; `e2e/technology-icons.spec.ts`.

Changed, frontend: `api/schema.d.ts` (regenerated), `types.ts`, `client.ts`;
`modules/technology/TechnologyPicker.tsx` (list only; the search moved out),
`TechnologyIcon.tsx`, `TechnologyForm.tsx` (Icon field, `name`), `panes.tsx`
(+ Technology), `queries.ts`, `testData.tsx`; `App.tsx`, `app/AppShell.tsx`,
`app/ProfileMenu.tsx`, `app/settings.test.tsx`; `e2e/start-app.mjs`,
`e2e/technology.spec.ts`. Removed: `app/SettingsDialog.tsx`.

Also: `docs/configuration.md`, `THIRD-PARTY-NOTICES.md`, `CLAUDE.md`, `.gitignore`,
`sonar-project.properties` (the vendored icons are not analysed), this file and
`screenshots-wp4/`.

## 8. Migration, deployment, rollback

`V202612111000__technology_icons.sql`, once per database: widens
`technology_technology.icon` to 64 characters (PostgreSQL, MySQL; SQLite does not enforce the
length), adds the nullable `technology_technology.starter`, creates `technology_icon`. No
data is changed: existing technologies keep their icons, get no logo, and no starter.

Deploy: back up the database, start the new version. With Docker nothing else; without, the
process creates `./ruedi-data` where it is started, or set `RUEDI_STORAGE_LOCAL_ROOT`.

Rollback: restore the backup. Without one: stop, drop `technology_icon`, drop the `starter`
column, set to null any `icon` that starts with `devicon:` or `upload:` (the previous version
only knows the generic names), delete this version's row from `ruedi_schema_history`, start
the previous version, remove the storage directory.

## 9. Tests and acceptance

Executed, all passing at the end:

- `./gradlew :backend:test` (SQLite): **277** tests (239 before; 38 new)
- `./gradlew :backend:test -Pdb=postgres`: **277**; `-Pdb=mysql`: **277**
  (containers from `backend/scripts/test-databases.sh`, removed afterwards)
- `npx vitest run`: **500** tests in 55 files (477 before; 23 new)
- `npx tsc -b`, `npx eslint src e2e`: clean; changed files formatted with Prettier
- `npx playwright test` against the packaged app: **27** tests (23 before; 4 new). Three
  full runs on the final code: one with all 27 passing, two with 26 passing and
  `full-model.spec.ts` failing, each time at a different step in the Model tree (a tree
  button not found; an address not reached). That test passed in all six runs on its own.
  WP1's handover already records it as failing now and then. It picks technologies through
  the search, so I cannot rule out that this work package made it fail more often; I did not
  measure the rate before the change.
- By hand against the packaged app with default settings: an uploaded icon and an added
  starter are there after the server was stopped and started again; the file lies under
  `./ruedi-data/icons/<workspace id>/`.

| Acceptance criterion | Result | Evidence |
|---|---|---|
| Empty workspace stays empty; `ang` shows Angular with its logo; picking adds one entity (unknown / unclassified) and assigns its id; no duplicate suggestion afterwards; existing data never overwritten; AngularJS distinct | met | `TechnologyStartersApiTest` (8 tests); e2e 1 |
| Mixed results, alias ambiguity, exact match precedence, concurrent creation, create from scratch with a starter of that name, cancellation | met | `TechnologyStartersApiTest`; `icons.test.tsx`, `search.test.tsx`; e2e 1 and 2 (unsaved owner form: catalogue entry stays, assignment does not) |
| Permission behaviour | not applicable | Ruedi has no users or permissions |
| Same ordered picker in all element and relationship flows and in the catalogue; ordering and save semantics kept; no new navigation, filters, starter management or editable store | met | one component; e2e 2 (container, then relationship), e2e 3 (catalogue); WP1's three picker tests unchanged and passing |
| Library search, paging, preview, change, remove with pinned Devicon assets; fallback; manifest coverage and validation; no CDN, no seeding | met | `StartersTest` (6), `TechnologyIconsApiTest`; e2e 3 (logos checked as loaded from `/api/technology-icons/…`) |
| Custom upload validates and normalizes on the server; old icon kept on failure and cancel; referenced assets protected; orphan lifecycle; no unsafe SVG; no cross-workspace access | met, with the deviation on SVG and WebP | `IconImagesTest` (6), `TechnologyIconsApiTest` (11); e2e 3 (SVG with a script uploads as PNG and nothing runs; refused file leaves the icon) |
| Logos persist after restart and appear across the UI | met | restart check above; one renderer |
| Export and import of icons | not applicable | no such feature exists (section 6) |
| Storage defaults to `./ruedi-data`, alternative root, validation, effective configuration reported, existing files protected from root changes | met, with the deviation that it is not edited in the app | `StorageUnusableTest`, `TechnologyIconsApiTest` (storage page, missing files); e2e 4; `docs/configuration.md` |
| Storage tests: read, write, delete, invalid root, traversal, symlink, atomicity, failed writes, permissions, cleanup; no S3 or Azure | met | `FileStorageTest` (5). A full disk is not simulated; it takes the same path as the failed write |
| Regression: WP1–WP3, Model, Views, MCP, merge | met | all earlier suites pass unchanged except one step of `technology.spec.ts` (+ Technology is the search now) |
| Browser check: empty, mixed, existing-only, custom create, icon library, upload errors, storage settings | met | `e2e/technology-icons.spec.ts`; `screenshots-wp4/01`–`09`, compared by eye with the six design assets at 1536 pixels |

Not verified: a screen reader; dark mode by eye for the new dialogs (logo tiles keep a white
ground in both modes by design); browsers other than Chrome; dropping a file by pointer (the
file input is tested; the drop handler is five lines); MySQL and PostgreSQL through the
browser; a really full disk; several instances on a shared volume.

## 10. Deviations from the specification and design

- **SVG and WebP are not accepted by the server.** The specification prefers server-side
  rasterization of SVG and lists WebP as accepted. The JDK decodes neither, and a server-side
  SVG renderer is the largest attack surface in this work package. Instead the app draws an
  SVG or WebP file to a PNG in the browser (as an image, where an SVG runs no script and
  loads nothing) and uploads that; the server sees only PNG. For a person in the app all four
  formats work. A REST client must send PNG or JPEG. The specification allows refusing SVG
  when no safe pipeline exists; refusing raw WebP is beyond what it allows.
- **File storage settings are read-only in the app**, and under Settings rather than in the
  admin. The design shows an editable field and "Save settings"; the owner asked for
  environment and yml only. "Test configuration" tests the configured directory.
- **The settings pane is grouped Personal / Application** (the design: Application → General,
  File storage). Appearance is the only personal setting; there is no General page.
- **An unusable storage directory does not stop startup** (section 2).
- **An upload is sent on "Use icon", before the form is saved.** The specification allows
  this ("Upload only on Use icon or existing save flow"); the consequence is the one-hour
  removal of uploads that were never saved, instead of none ever existing.
- **The icon is a string reference, not an object.** The specification's shape is called
  conceptual; the repository already had a string.
- **Generic icons of WP1 remain valid** but the picker no longer offers them: a technology
  that has one keeps it until its icon is changed.
- **"Create from scratch" in an owner's form creates at once** (as WP1), in the catalogue it
  opens the form. Both are what the specification asks.
- **No "popular" flag**: the five starters shown before typing are the first of the manifest.

## 11. Known limitations

- `/api/admin/storage` shows the server's directory to anyone who can reach the API, as
  everything else is open: Ruedi has no sign-in. Marked `shortcut:` in `Storage.kt`; restrict
  it when users exist.
- Uploaded pictures are capped by decoded size (4096 × 4096) and bytes, not by time: a
  crafted but valid picture still costs one decode of up to 16.7 million pixels.
- If a removal's transaction fails after the file was deleted, a record without a file
  remains until the next sweep; if someone assigned exactly that id in between (it is
  unguessable and was unused), that technology would show its initial.
- If the database commit of an upload fails after the file was written and the compensating
  delete also fails, a file without a record remains. Nothing serves it; nothing lists the
  directory to find it.
- The picker's library tab has no variant choice (plain, line, wordmark).
- Starters are English only, and "popular" is editorial.
- A workspace that renamed an added starter is not offered that starter again (it "has" it).
  To get a fresh one, create it from scratch or delete the renamed entry.
- The merge dialog shows an icon conflict as the raw reference text.
- In the browser tests that pick a technology by name (`pickTechnology`), a name a starter
  has is now added from the starter, so it gets a logo and a category where it had none.
- WP1–WP3's limitations still apply.

## 12. Blockers and incidents

- No blockers.
- `feat/technology-management` is checked out in another worktree, at an older commit; the
  work was done on this session's worktree branch and pushed from there. That other checkout
  is behind the rebased branch and must be reset to it before it is used again.
- I first merged `master` into the branch locally instead of rebasing. The owner stopped
  that; the merge was never pushed.
- CodeQL reported the upload preview (`<img src>` of a `blob:` address the page itself makes
  for the chosen file) as possible XSS. A `blob:` address in an image cannot run anything;
  the preview is now painted as a background, which is no sink at all.
- `npm ci` was run in `frontend/`. `devicon@2.18.0` was downloaded to the session's scratch
  folder to make the icon subset; it is not a dependency of the project.
- The packaged app ran on ports 18194–18196 with scratch databases and storage folders and
  was stopped by its own pid each time. The MySQL and PostgreSQL test containers were started
  with `backend/scripts/test-databases.sh` and removed.
