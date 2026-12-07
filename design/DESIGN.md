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
| Everything else | the UI's existing neutral greys, and the three model tones below | the same |

There is one brand green, for the logo, primary buttons and the focus ring. It is the
same in light and dark mode. White on it has a contrast of 5.0:1. In light mode it is
also the person tone of the model colours below; in dark mode the person tone is a
lighter green so that it can be read on a dark canvas. Blue and amber, the other two
model tones, are the only colours besides green. On cards and frames each tone also
appears as a faint tint and a softer border of itself.

## Model colours

Elements of the model are drawn in one of three tones, so that colour means the same in
the tree, the cards, the forms and the views.

| Tone | Means | Light | Dark |
| --- | --- | --- | --- |
| Green | A person | `--primary`, `#15803D` | `oklch(0.72 0.16 150)` |
| Blue | Internal software | `oklch(0.49 0.18 258)` | `oklch(0.74 0.145 258)` |
| Amber | External software | `oklch(0.53 0.15 70)` | `oklch(0.8 0.14 76)` |

- A person is green, whether internal or external. An external person stays green and
  gets a dashed border, and the card says "external".
- A software system is blue, or amber when it is external.
- A container or component takes the tone of its software system.
- Deployment elements stay neutral for now.

Selection is a neutral outline, never one of the three tones.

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
| Model tones | The tokens `--person`, `--internal` and `--external` in `frontend/src/index.css`; the function and class names in `frontend/src/modules/model/tone.ts` |
| Logo component | `frontend/src/components/Logo.tsx`, used in the top bar and the admin sidebar |
| Favicon | `frontend/public/favicon.svg`, a copy of `mark.svg` |

Components take their colour from the tokens. Use `bg-primary`, `text-primary` and
`ring-ring` for green; do not write a green into a component.

For an element's colour, ask `toneOf`; do not decide a colour in a component.
