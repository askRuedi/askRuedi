# askRuedi design

## Logo

| File | Use |
| --- | --- |
| `logo.svg` | Mark and wordmark, on light backgrounds |
| `logo-on-dark.svg` | Mark and wordmark, on dark backgrounds |
| `mark.svg` | The mark alone: favicon, app icon, top bar |
| `mark-mono.svg` | The R in one colour (`currentColor`), where the tile cannot be used |
| `github-icon.png` | The mark as a full square, 1024 px: the GitHub organisation picture, which GitHub rounds itself |

The wordmark is "ask" in black (white on dark) and "Ruedi" in blue, set in Schibsted
Grotesk Bold and converted to outlines, so the files need no font. Keep clear space of
half the mark's height around the logo. Do not recolour, stretch or re-set it.

## Colours

| Role | Light | Dark |
| --- | --- | --- |
| Blue: logo, primary buttons, focus ring | `#1168BD`, `oklch(0.517 0.154 253.497)` | the same |
| Text on blue | white | white |
| Text | black | white |
| Model elements | C4-PlantUML's palette, below | the same |
| Everything else | the UI's existing neutral greys | the same |

There is one brand blue, for the logo, primary buttons and the focus ring. It is
C4-PlantUML's Software System blue, so the brand and a default diagram are one colour. It is the
same in light and dark mode. White on it has a contrast of 5.6:1. It is also the base colour of a
workspace's model elements unless another is chosen (see Workspace and group colours).

## Model colours

Ruedi takes over C4-PlantUML's colours 1:1. The values come from `C4_Context.puml`,
`C4_Container.puml`, `C4_Component.puml` and `C4.puml` on the master branch of
github.com/plantuml-stdlib/C4-PlantUML.

| Element | Fill | Border | Text |
| --- | --- | --- | --- |
| Person | `#08427B` | `#073B6F` | `#FFFFFF` |
| Software System | `#1168BD` | `#3C7FC0` | `#FFFFFF` |
| Container | `#438DD5` | `#3C7FC0` | `#FFFFFF` |
| Component | `#85BBF0` | `#78A8D8` | `#000000` |
| External Person | `#686868` | `#8A8A8A` | `#FFFFFF` |
| External Software System | `#999999` | `#8A8A8A` | `#FFFFFF` |
| External Container | `#B3B3B3` | `#A6A6A6` | `#FFFFFF` |
| External Component | `#CCCCCC` | `#BFBFBF` | `#000000` |

A boundary, the frame around what sits inside a system or a container, has a dashed
`#444444` border, no background and its label in `#444444`. A relationship line and its
label are `#666666`.

The values are used as they are. Ruedi does not adjust, tint or lighten them. The only
other colours are the ones a workspace or a group can be given (see Workspace and group
colours).

The rule:

1. An element's colour follows from its type and from whether it is external. That gives
   one of the eight rows above. The workspace's colour, or a group's for what is in the
   group, replaces the blue of the internal rows (see Workspace and group colours).
2. A person or a software system is external by its own `external` field. A container or a
   component is external when its software system is.
3. Wherever an element is shown in colour, it is shown the same way: a shape filled with
   its fill colour, with its border colour and its text colour. On the canvas that is the
   whole card. In small places (the tree, Model's cards, the head of the element form, the
   legend, the minimap) it is a small filled tile or swatch.
4. Nothing else marks an element as external: no dashed border, no second colour. The card
   says so in words, next to its type, because C4 asks for the type to be explicit.
5. Deployment elements have no colour yet. Ruedi has no deployment views, so C4-PlantUML's
   deployment palette is not taken over. They stay in the UI's neutral colours.
6. The colours are the same in light and dark mode, because C4-PlantUML has one palette.
   The exception is the boundary and the relationship line. C4-PlantUML draws them dark
   grey on a white page; on Ruedi's dark canvas they take the UI's light neutral, so that
   they can be seen. In light mode they are exactly `#444444` and `#666666`.
7. Selection is a neutral outline in the foreground colour.
8. No colour stands for a kind of element beyond the C4 ladder. An element is green, say,
   only through its workspace's or its group's colour.

The legend above the canvas is the key to the open view, as C4 asks. It has one entry for
each kind of element that is on the view, each a swatch filled in that kind's colours, in
this order: Person, Software System, Container, Component, External Person, External
Software System, External Container, External Component. A kind that is not on the view
has no entry.

### How the palette is built

There is one base colour, the Software System blue. The other blues are functions of it,
written in CSS in `frontend/src/index.css`:

```css
--c4-base: #1168BD;

--c4-person:           hsl(from var(--c4-base) h calc(s + 4.29) calc(l - 14.71));
--c4-person-border:    hsl(from var(--c4-base) h calc(s + 4.64) calc(l - 17.25));
--c4-system:           var(--c4-base);
--c4-system-border:    hsl(from var(--c4-base) h calc(s - 31.11) calc(l + 9.02));
--c4-container:        hsl(from var(--c4-base) h calc(s - 20.02) calc(l + 14.51));
--c4-container-border: hsl(from var(--c4-base) h calc(s - 31.11) calc(l + 9.02));
--c4-component:        hsl(from var(--c4-base) h calc(s - 5.39) calc(l + 32.75));
--c4-component-border: hsl(from var(--c4-base) h calc(s - 28.32) calc(l + 25.49));

--c4-external-person:           #686868;
--c4-external-person-border:    #8A8A8A;
--c4-external-system:           #999999;
--c4-external-system-border:    #8A8A8A;
--c4-external-container:        #B3B3B3;
--c4-external-container-border: #A6A6A6;
--c4-external-component:        #CCCCCC;
--c4-external-component-border: #BFBFBF;

--c4-boundary: #444444;
--c4-line: #666666;
```

`--c4-base` is the only blue in the palette. Every other element colour is computed from
it or is one of the fixed greys. The external greys, the boundary and the line do not
depend on it: external is the same ladder without colour, whatever the base.

With the default base a browser computes all eight fills exactly as in the table above.
Two borders come out one step off in one channel: Person `#073C6F` (C4-PlantUML:
`#073B6F`) and Component `#78A9D8` (C4-PlantUML: `#78A8D8`). C4-PlantUML's borders use a
hue 0.35 degrees away from its fills, and one function per border cannot match both. The
difference is accepted and not hard-coded away.

The table below was derived by measuring C4-PlantUML's eight fills. It is not taken from
C4-PlantUML's documentation, which does not explain its colours.

| Element | Fill | HSL hue | HSL saturation | HSL lightness | OKLCH L | OKLCH C | OKLCH h | Text | Contrast of text on fill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Person | `#08427B` | 209.7° | 87.8 % | 25.7 % | 0.379 | 0.111 | 253.4° | white | 10.12 |
| Software System | `#1168BD` | 209.7° | 83.5 % | 40.4 % | 0.517 | 0.154 | 253.5° | white | 5.62 |
| Container | `#438DD5` | 209.6° | 63.5 % | 54.9 % | 0.629 | 0.132 | 250.2° | white | 3.49 |
| Component | `#85BBF0` | 209.7° | 78.1 % | 73.1 % | 0.775 | 0.095 | 248.7° | black | 10.36 |
| External Person | `#686868` | none | 0 % | 40.8 % | 0.517 | 0 | none | white | 5.57 |
| External Software System | `#999999` | none | 0 % | 60.0 % | 0.683 | 0 | none | white | 2.85 |
| External Container | `#B3B3B3` | none | 0 % | 70.2 % | 0.767 | 0 | none | white | 2.10 |
| External Component | `#CCCCCC` | none | 0 % | 80.0 % | 0.845 | 0 | none | black | 13.08 |

What the numbers show:

- **One hue.** The four internal fills share one HSL hue, 209.7°.
- **Coarser is darker.** HSL lightness rises with every level down: about 26 %, 40 %, 55 %,
  73 %. In OKLCH the steps are +0.139, +0.112, +0.145.
- **Saturation** is high and not constant: 88 %, 84 %, 64 %, 78 %.
- **External is the same ladder without colour.** The external fills are neutral greys at
  HSL lightness 41 %, 60 %, 70 %, 80 %. Each is lighter than its internal counterpart
  (OKLCH +0.138, +0.166, +0.137, +0.071).
- **Text** is white on all but the lightest level, where it is black.
- **Borders:** the Person's border is slightly darker than its fill; Software System and
  Container share one border, `#3C7FC0`; the Component's border is slightly darker than its
  fill. External Person and External Software System share `#8A8A8A`.
- **Contrast.** White on the Container fill (3.49), on External Software System (2.85) and
  on External Container (2.10) is below the 4.5 that WCAG AA asks of normal text. That is
  how C4-PlantUML is; Ruedi takes it over as it is for now.

To get a diagram in another colour, change `--c4-base`. The functions keep the base's hue
and shift its saturation and lightness per level, so a red or green base gives a red or
green ladder. The external greys and the text colours stay. With `#BD1111`, for example,
Person, Software System, Container and Component become `#7B0808`, `#BD1111`, `#D54343` and
`#F08585`.

### Workspace and group colours

A workspace has one of ten base colours, and a group can have one of its own. A colour
is another base for the same functions, so the elements get that colour's four shades in
place of the blues. A workspace is blue, C4-PlantUML's and the brand's, unless another colour
is chosen in its dialog.

| Name | Base |
| --- | --- |
| Blue | `#1168BD`, C4-PlantUML's and the brand's |
| Violet | `#6D28D9` |
| Magenta | `#BE185D` |
| Red | `#B91C1C` |
| Amber | `#B45309` |
| Yellow | `#8A6E00`, a dark yellow |
| Green | `#15803D` |
| Teal | `#0F766E` |
| White | `#FFFFFF` |
| Black | `#000000` |

The first eight are in the order of the colour wheel, starting at the brand blue, the default. White
and black are special: there are no shades to compute, so every type has the same fill and
the border shows the shape. White has black text and a `#444444` border; black has white
text and a `#8A8A8A` border, so that both are seen on the light and on the dark canvas.

The rule:

1. An element takes the colour of its own group, or else of the nearest group around what
   it sits inside. A container of a system in a green group is green, unless the container
   is in a group with a colour of its own.
2. A group without a colour changes nothing: the colour from further out, or the
   workspace's, stays.
3. External elements stay grey, whatever their group's colour. So do deployment elements.
4. The legend above the canvas keeps one entry per kind of element, in the workspace's
   colour. It does not list group colours.
5. In the tree a coloured group's folder sits on a small tile in the group's colour.

The bases are the `.c4-tint-*` classes in `frontend/src/index.css`; `.c4-tint` computes
the shades again from the base it finds; `frontend/src/app/colours.tsx` names them and
has the picker. The shell puts the workspace's classes on the document. `tintOf` in
`c4Colour.ts` decides which classes an element gets from its groups. White text on the Container shade is between 2.6:1 (Yellow) and 4.3:1
(Red), as with the blue's 3.5:1 below what WCAG AA asks.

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
| Model colours | The `--c4-*` tokens in `frontend/src/index.css`; the palette and the function that gives an element its row in `frontend/src/modules/model/c4Colour.ts` |
| Logo component | `frontend/src/components/Logo.tsx`, used in the top bar and the admin sidebar |
| Favicon | `frontend/public/favicon.svg`, a copy of `mark.svg` |

Components take their colour from the tokens. Use `bg-primary`, `text-primary` and
`ring-ring` for blue; do not write a blue into a component.

For an element's colour, ask `paletteRowOf` and draw with what `PALETTE` gives for that
row, and add the class names `tintOf` gives; do not decide a colour in a component.
