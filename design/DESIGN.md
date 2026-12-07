# askRuedi design

## Logo

| File | Use |
| --- | --- |
| `logo.svg` | Mark and wordmark, on light backgrounds |
| `logo-on-dark.svg` | Mark and wordmark, on dark backgrounds |
| `mark.svg` | The mark alone: favicon, app icon, top bar |
| `mark-mono.svg` | The R in one colour (`currentColor`), where the tile cannot be used |
| `github-icon.png` | The mark as a full square, 1024 px: the GitHub organisation picture, which GitHub rounds itself |

The wordmark is "ask" in black (white on dark) and "Ruedi" in green, set in Schibsted
Grotesk Bold and converted to outlines, so the files need no font. Keep clear space of
half the mark's height around the logo. Do not recolour, stretch or re-set it.

## Colours

| Role | Light | Dark |
| --- | --- | --- |
| Green: logo, primary buttons, focus ring | `#15803D`, `oklch(0.527 0.154 150.069)` | the same |
| Text on green | white | white |
| Text | black | white |
| Everything else | the UI's existing neutral greys | the same |

There is one green. It is the same in light and dark mode and has no tints. White on
it has a contrast of 5.0:1.

## Typography

| Role | Typeface | Use |
| --- | --- | --- |
| Sans | Schibsted Grotesk Variable | All UI text and headings |
| Mono | JetBrains Mono Variable | Keys, URLs, code |

Weights: 400 for text, 500 (`font-medium`) for buttons and labels, 600 (`font-semibold`)
for headings. Page headings add `tracking-tight`. Only the wordmark is 700. Sizes stay
on the Tailwind scale the UI uses.

## Where it lives in the UI

| What | Where |
| --- | --- |
| Colours and fonts | The shadcn tokens in `frontend/src/index.css` (`--primary`, `--ring`, `--font-sans`, `--font-mono`) |
| Logo component | `frontend/src/components/Logo.tsx`, used in the top bar and the admin sidebar |
| Favicon | `frontend/public/favicon.svg`, a copy of `mark.svg` |

Components take their colour from the tokens. Use `bg-primary`, `text-primary` and
`ring-ring` for green; do not write a green into a component.
