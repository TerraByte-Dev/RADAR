// Renderer spec 1.1: the contrast table, recomputed from tokens.css. Text under 4.5 fails;
// display text and component boundaries under 3 fail. Translucent surfaces are composited
// first, as radar-design/final/_contrast.js does.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const css = readFileSync(join(__dirname, 'tokens.css'), 'utf8')

function block(selector: RegExp): Record<string, string> {
  const m = selector.exec(css)
  if (!m) throw new Error(`no block for ${selector}`)
  const body = css.slice(m.index + m[0].length, css.indexOf('}', m.index))
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((d) => [d[1], d[2].trim()]))
}
const dark = block(/^:root\s*\{/m)
const light = { ...dark, ...block(/^:root\[data-theme='light'\]\s*\{/m) }

type RGB = [number, number, number]
function rgba(v: string): { rgb: RGB; a: number } {
  const hex = /^#([0-9a-f]{6})$/i.exec(v)
  if (hex) return { rgb: [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) as RGB, a: 1 }
  const fn = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)$/.exec(v)
  if (fn) return { rgb: [+fn[1], +fn[2], +fn[3]], a: +fn[4] }
  if (v === 'transparent') return { rgb: [0, 0, 0], a: 0 }
  throw new Error(`not a colour: ${v}`)
}
const over = (fg: string, bg: RGB): RGB => {
  const { rgb, a } = rgba(fg)
  return rgb.map((c, i) => Math.round(c * a + bg[i] * (1 - a))) as RGB
}
const lum = (c: RGB): number => {
  const s = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]
}
const ratio = (a: RGB, b: RGB): number => {
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

const SURFACES = ['bg', 'bg-1', 'bg-2', 'bg-3', 'zone', 'acc-wash over bg-1', 'scanline over bg-1'] as const
function surface(t: Record<string, string>, s: (typeof SURFACES)[number]): RGB {
  if (s === 'acc-wash over bg-1') return over(t['acc-wash'], rgba(t['bg-1']).rgb)
  if (s === 'scanline over bg-1') return over(t.scan, rgba(t['bg-1']).rgb)
  return rgba(t[s]).rgb
}

// The table in renderer spec 1.1, row by row, in the order of SURFACES. Its figures were rounded
// twice (to two places, then one), so a match is within 0.06.
const TABLE: Record<'dark' | 'light', Record<string, number[]>> = {
  "dark": {
    "fg": [17.41, 15.94, 14.4, 12.47, 14.85, 13.25, 15.94],
    "fg-2": [12.02, 11, 9.93, 8.6, 10.25, 9.14, 11],
    "fg-3": [7.98, 7.3, 6.59, 5.71, 6.8, 6.07, 7.3],
    "acc-ink": [12.45, 11.39, 10.29, 8.91, 10.61, 9.47, 11.39]
  },
  "light": {
    "fg": [15.41, 16.53, 14.83, 13.78, 14.85, 14.87, 16.53],
    "fg-2": [8.93, 9.58, 8.59, 7.98, 8.61, 8.62, 9.58],
    "fg-3": [5.77, 6.19, 5.55, 5.16, 5.56, 5.57, 6.19],
    "acc-ink": [6.24, 6.7, 6.01, 5.58, 6.02, 6.03, 6.7]
  }
}

describe('tokens.css', () => {
  it('defines the same tokens in both themes', () => {
    const own = block(/^:root\[data-theme='light'\]\s*\{/m)
    const colours = Object.keys(dark).filter((k) => !/^(display|mono|body|track|label-track|s\d|r\d|t-|ease)/.test(k))
    expect(Object.keys(own).sort()).toEqual(colours.sort())
    for (const k of ['zone', 'acc-fill', 'on-acc', 'acc-deep', 'scan', 'bar-1', 'bar-2']) expect(dark).toHaveProperty(k)
  })

  for (const [name, theme] of [
    ['dark', dark],
    ['light', light]
  ] as const) {
    describe(name, () => {
      for (const [text, row] of Object.entries(TABLE[name])) {
        it(`--${text} reads at 4.5 or more on every surface, as the spec's table says`, () => {
          SURFACES.forEach((s, i) => {
            const r = ratio(rgba(theme[text]).rgb, surface(theme, s))
            expect(r, `${text} on ${s}`).toBeGreaterThanOrEqual(4.5)
            expect(Math.abs(r - row[i]), `${text} on ${s}: ${r.toFixed(2)}, the spec says ${row[i]}`).toBeLessThanOrEqual(0.06)
          })
        })
      }

      it('text on the filled button reads at 4.5 or more', () => {
        const r = ratio(rgba(theme['on-acc']).rgb, rgba(theme['acc-fill']).rgb)
        expect(r).toBeGreaterThanOrEqual(4.5)
        expect(r).toBeCloseTo(name === 'dark' ? 9.95 : 5.92, 0)
      })

      it('green marks and the filled button stand out from the window at 3 or more', () => {
        for (const s of ['bg', 'bg-1'] as const) expect(ratio(rgba(theme.acc).rgb, rgba(theme[s]).rgb), `acc on ${s}`).toBeGreaterThanOrEqual(3)
        expect(ratio(rgba(theme['acc-fill']).rgb, rgba(theme.bg).rgb)).toBeGreaterThanOrEqual(3)
      })
    })
  }
})
