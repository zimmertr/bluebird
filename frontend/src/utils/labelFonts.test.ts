import { describe, expect, it } from 'vitest'
import type { StyleSpecification } from 'maplibre-gl'
import indexHtml from '../../index.html?raw'
import { LABEL_FONT, LABEL_FONT_FACES, withLabelFonts } from './labelFonts'

const faces = (name: string) => {
  const declared = LABEL_FONT_FACES[name]
  if (!Array.isArray(declared)) throw new Error(`${name} declares no files`)
  return declared
}

// The map's labels in Inter (record 0360): each font name the basemap's style
// sets a label in is declared with Inter's files, so MapLibre draws them in
// the browser and asks the glyph server only for what Inter lacks.
describe('the label fonts', () => {
  it('declares the three names OpenFreeMap sets its labels in, and no other', () => {
    expect(Object.keys(LABEL_FONT_FACES).sort()).toEqual(['Noto Sans Bold', 'Noto Sans Italic', 'Noto Sans Regular'])
    expect(Object.values(LABEL_FONT).sort()).toEqual(Object.keys(LABEL_FONT_FACES).sort())
  })

  it('gives each name a file per script, Latin first', () => {
    for (const name of Object.values(LABEL_FONT)) {
      const urls = faces(name).map((face) => face.url)
      expect(urls).toHaveLength(7)
      expect(urls[0]).toMatch(/inter-latin-(wght|700)-/)
      expect(new Set(urls).size).toBe(7)
    }
  })

  // MapLibre draws a declared file at the weight and slant it holds, so the
  // bold must be a file that is bold and the italic one that leans.
  it('draws each name from a file of its own weight and slant', () => {
    for (const face of faces(LABEL_FONT.regular)) expect(face.url).toMatch(/-wght-normal/)
    for (const face of faces(LABEL_FONT.italic)) expect(face.url).toMatch(/-wght-italic/)
    for (const face of faces(LABEL_FONT.bold)) expect(face.url).toMatch(/-700-normal/)
  })

  // The grammar MapLibre parses: `U+A5` or `U+0-10FFFF`. An entry it cannot
  // read is dropped with a warning, and a file with none left covers nothing.
  it('states every range in the grammar MapLibre reads', () => {
    for (const name of Object.values(LABEL_FONT)) {
      for (const face of faces(name)) {
        expect(face['unicode-range']!.length).toBeGreaterThan(0)
        for (const range of face['unicode-range']!) expect(range).toMatch(/^U\+[0-9A-F]{1,6}(-[0-9A-F]{1,6})?$/)
      }
    }
  })

  it('covers the letters and digits of an English name in its first file', () => {
    const [first] = faces(LABEL_FONT.regular)
    expect(first['unicode-range']).toContain('U+0000-00FF')
  })

  // The page preloads this file for its own text, so the map's regular
  // labels are drawn from a file the browser already holds.
  it('draws regular Latin labels from the file the page preloads', () => {
    const file = faces(LABEL_FONT.regular)[0].url.split('/').pop()!
    expect(indexHtml).toContain(file)
  })
})

describe('withLabelFonts', () => {
  const style: StyleSpecification = {
    version: 8,
    glyphs: 'https://tiles.example/fonts/{fontstack}/{range}.pbf',
    sources: {},
    layers: [],
  }

  it('adds the faces and leaves the rest of the style as it was', () => {
    const out = withLabelFonts(style)
    expect(out['font-faces']).toEqual(LABEL_FONT_FACES)
    expect(out.glyphs).toBe(style.glyphs)
    expect(out.layers).toBe(style.layers)
    expect(style).not.toHaveProperty('font-faces')
  })

  it("keeps a face the style declared for a name that is not a label font's", () => {
    const out = withLabelFonts({ ...style, 'font-faces': { 'Some Face': 'https://tiles.example/some.woff2' } })
    expect(out['font-faces']).toMatchObject({ 'Some Face': 'https://tiles.example/some.woff2', ...LABEL_FONT_FACES })
  })
})
