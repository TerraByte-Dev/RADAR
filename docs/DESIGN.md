# RADAR design system

The rules the renderer is held to. Most of them are enforced by tests in
`src/renderer/src/styles/`, so a change that breaks one fails `npm test`.

## Tokens

`src/renderer/src/styles/tokens.css` is **the only file in the renderer that holds a colour
value**. Tailwind's theme (`tailwind.config.js`) and every component read its CSS variables; no
other CSS or TSX file may name a colour (`styles.test.ts`).

| Role | Variables |
|---|---|
| Surfaces, darkest to lightest | `--bg`, `--bg-1`, `--bg-2`, `--bg-3`, `--zone` (the scope's disc) |
| Rules | `--line`, `--line-2` |
| Text | `--fg`, `--fg-2`, `--fg-3` |
| Accent | `--acc` (dark `#52e2b5`), `--acc-ink` (text), `--acc-fill` (the filled button), `--on-acc` (text on it), `--acc-wash`, `--acc-line`, `--acc-deep` |
| Secondary text | `--ice` for verification and project tags, `--sand` for decisions and owner steps |
| Effects | `--glow`, `--glow-f`, `--scan`, `--shadow`, `--scrim` |
| Spacing | `--s1`…`--s6`: 4, 8, 12, 16, 24, 32 px |
| Radii | `--r1`…`--r3`: 7, 10, 15 px |
| Motion | `--t-fast` 90 ms, `--t-base` 160 ms, `--t-slow` 240 ms, `--ease` |

**Dark is the default.** Light is `data-theme="light"` on `<html>` and is a token swap only: the
same variables, redefined; every green goes to a dark ink and the glows switch off. The app
follows the system theme until you press `T`. `tokens.test.ts` checks that both themes define
the same tokens, that body text reads at 4.5:1 or more on every surface, and that the accent and
the filled button stand out from the window at 3:1 or more.

The main process paints the window with the dark `--bg` and `--fg-3` before the page loads, and
the native window controls take the theme's colours through the `window.titleBar` route.

## Type

Inter is the variable face for headings, text and controls. IBM Plex Mono is reserved for
the radar, file paths, times and keycaps. VT323 remains bundled for legacy assets. All
three use the SIL Open Font License 1.1 and ship with their licences.

## Navigation

Above 1180 px, a collapsible sidebar holds the four views, pinned projects, Add projects,
Shortcuts and Settings. Narrow windows use tabs. A name opens the project. Selecting
the task reveals actions. The board search filters project names, tags, summaries and next
steps. The command palette covers all projects and actions, and Recall searches the underlying
records. The Continue card grows with its content. One-line density stays compact.

Every `@font-face` uses `font-display: block`, and nothing loads a font from outside the bundle.

## Motion

Transitions only: no keyframes and no animation loop anywhere in the renderer. Every transition
sits inside `@media (prefers-reduced-motion: no-preference)`, the timing tokens drop to 0 ms under
`reduce`, nothing scrolls smoothly, and Tailwind's transition, duration, ease and delay utilities
are switched off so none can ship outside that query.

## The Scope

`src/renderer/src/lib/scope.ts` is a pure function of the projects and the box it is drawn in: no
DOM, no canvas, no measuring, so the layout is identical in tests and in the app.

- **Distance is days since last work**, on one radial scale whose rings (1 day, 1 week, 6 weeks,
  then the far band) are the same thresholds as Pick up's groups.
- **Bearing** is one of 46 slots, given to a project the first time it is drawn and stored, so a
  project never moves round the dial.
- Paused projects are hollow where their last work puts them; archived ones sit hollow on the
  rim. The reticle marks focus pins and the live ring marks an agent session. The stationary sweep and dial ticks are decorative.
- Labels take advance widths from a built-in table; names that do not fit are listed as
  *Tucked away* rather than overlapping.

## Project memory

The board filters narrow the list and its keyboard targets. Scope always shows the full board.
Recall reads visible, parseable project records already in memory. Selections keep project ids, revisions
and result positions in memory across views. The app drops excerpts when the BLIP changes or
leaves the visible board. A handoff preview
uses a native modal dialog, keeping typing and keyboard shortcuts out of the underlying queue.

## Accessibility

Every view is checked with axe in both themes by the e2e suite (`e2e/a11y.spec.ts`), at 200% zoom
nothing scrolls sideways, focus never falls to the page when a view or overlay changes, and
every binding in the keymap (`lib/keymap.ts`, the one table the status bar, the palette and the
keys sheet are generated from) works without a mouse.
