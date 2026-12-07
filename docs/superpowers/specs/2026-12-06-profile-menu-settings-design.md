# Profile menu and settings page

## Intent

The top bar gets a profile icon at its right end, after **Admin**. It is the future home of
sign-in and account once ruedi has authentication. Until then it opens a dropdown with one
entry, **Settings**, which leads to a settings page. The page's only setting for now is the
colour mode: light, dark or system.

Today the colour mode can only be changed from inside `/admin`. The settings page is the
first way to change it from the main app.

## Goals

- A profile icon on every screen outside the admin, right of **Admin** in the top bar.
- A dropdown under it with one entry, **Settings**.
- A page at `/settings` with an Appearance section: Light, Dark, System.

## Non-goals

- Authentication, users, a real profile. The icon is a generic placeholder.
- Any setting other than the colour mode.
- Changes to the admin's own header. Its toggle stays and changes the same setting.
- Storing settings on the server. The colour mode stays in the browser, as it is today.

## Approaches

1. **A page at `/settings`** (chosen). The user asked for a page, and it has room to grow
   when authentication brings account settings.
2. A dialog over the current screen, like the MCP dialog (`?mcp`). Fits a single setting
   well, but settings will grow and a dialog would have to be replaced then.
3. The three modes directly in the dropdown, no page. Smallest, but it is the admin's
   toggle again and leaves no place for later settings.

## Design

- `frontend/src/app/ProfileMenu.tsx`: a ghost icon button (lucide `CircleUserRoundIcon`,
  accessible name "Profile") that opens a `DropdownMenu` aligned to the right edge, with
  one item, **Settings**, linking to `/settings`. Rendered by `TopBar` after the Admin link.
- `frontend/src/app/SettingsPage.tsx`: uses `Page`. A heading "Settings" and an
  "Appearance" section with a radio group for Light, Dark and System, bound to `useTheme`
  from `@/components/theme-provider`. A line of help text says the choice is kept in this
  browser.
- `App.tsx`: a `/settings` route. `/settings/mcp` keeps redirecting to the MCP dialog.
- The MVP spec's screen table gets a `/settings` row.
- Unit tests render the Appearance section and check that the stored mode is the one
  chosen (System when nothing is stored), and that the profile button opens a menu. The
  unit tests have no browser, so the click through to the page and the switch itself are
  checked in a real browser, not by a kept test.

## Left to the builder

Exact spacing and wording, and whether the radio group is the kit's `RadioGroup` or a
segmented control, as long as it reads as one choice of three.
