/**
 * The map's labels in the app's typeface (record 0360).
 *
 * MapLibre draws a label from glyph ranges a server rendered, and the
 * basemap's server renders Noto Sans, so every word on the map stood in a
 * second face beside a panel in Inter. A style may instead declare a font
 * file per font name (`font-faces`), and MapLibre then draws every codepoint
 * that file covers in the browser, from the file itself. So the three names
 * OpenFreeMap's style sets its labels in are each declared here with Inter's
 * files, one per script with the range the package gives it, and a codepoint
 * Inter has no glyph for is still asked of the glyph server.
 *
 * That is why the names stay Noto's: a codepoint outside these ranges is
 * fetched as `{fontstack}/{range}.pbf`, and OpenFreeMap serves each of its
 * fonts alone and no stack of two, so a layer that named Inter first would
 * ask for a file that is not there. The name is the glyph server's, and what
 * draws under it is Inter wherever Inter can.
 *
 * A declared file is drawn at the weight and slant it holds, since MapLibre
 * reads neither from the name once a file answers for it. The regular and the
 * italic are the variable package's files, whose resting weight is 400 and
 * which the page has fetched already for its own text; the bold is the static
 * 700, the one reason the static package is a dependency. A file is fetched
 * when a codepoint in its range is first drawn, so a map of Latin names costs
 * the two Latin files and no more.
 */
import type { FontFacesSpecification, StyleSpecification } from 'maplibre-gl'
import ranges from '@fontsource-variable/inter/unicode.json'
import latin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import latinExt from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?url'
import vietnamese from '@fontsource-variable/inter/files/inter-vietnamese-wght-normal.woff2?url'
import cyrillic from '@fontsource-variable/inter/files/inter-cyrillic-wght-normal.woff2?url'
import cyrillicExt from '@fontsource-variable/inter/files/inter-cyrillic-ext-wght-normal.woff2?url'
import greek from '@fontsource-variable/inter/files/inter-greek-wght-normal.woff2?url'
import greekExt from '@fontsource-variable/inter/files/inter-greek-ext-wght-normal.woff2?url'
import latinItalic from '@fontsource-variable/inter/files/inter-latin-wght-italic.woff2?url'
import latinExtItalic from '@fontsource-variable/inter/files/inter-latin-ext-wght-italic.woff2?url'
import vietnameseItalic from '@fontsource-variable/inter/files/inter-vietnamese-wght-italic.woff2?url'
import cyrillicItalic from '@fontsource-variable/inter/files/inter-cyrillic-wght-italic.woff2?url'
import cyrillicExtItalic from '@fontsource-variable/inter/files/inter-cyrillic-ext-wght-italic.woff2?url'
import greekItalic from '@fontsource-variable/inter/files/inter-greek-wght-italic.woff2?url'
import greekExtItalic from '@fontsource-variable/inter/files/inter-greek-ext-wght-italic.woff2?url'
import latinBold from '@fontsource/inter/files/inter-latin-700-normal.woff2?url'
import latinExtBold from '@fontsource/inter/files/inter-latin-ext-700-normal.woff2?url'
import vietnameseBold from '@fontsource/inter/files/inter-vietnamese-700-normal.woff2?url'
import cyrillicBold from '@fontsource/inter/files/inter-cyrillic-700-normal.woff2?url'
import cyrillicExtBold from '@fontsource/inter/files/inter-cyrillic-ext-700-normal.woff2?url'
import greekBold from '@fontsource/inter/files/inter-greek-700-normal.woff2?url'
import greekExtBold from '@fontsource/inter/files/inter-greek-ext-700-normal.woff2?url'

/**
 * The font names a label layer is set in: the three OpenFreeMap's style
 * uses, which the app's own layers name too, so one declaration below covers
 * the basemap's words and the app's.
 */
export const LABEL_FONT = {
  regular: 'Noto Sans Regular',
  bold: 'Noto Sans Bold',
  italic: 'Noto Sans Italic',
} as const

/**
 * Inter's scripts in the order a codepoint is tried against them: Latin
 * first, since nearly every label is Latin and a few marks stand in three
 * ranges at once.
 */
const SCRIPTS = ['latin', 'latin-ext', 'vietnamese', 'cyrillic', 'cyrillic-ext', 'greek', 'greek-ext'] as const
type Script = (typeof SCRIPTS)[number]

const FILES: Record<keyof typeof LABEL_FONT, Record<Script, string>> = {
  regular: {
    latin,
    'latin-ext': latinExt,
    vietnamese,
    cyrillic,
    'cyrillic-ext': cyrillicExt,
    greek,
    'greek-ext': greekExt,
  },
  bold: {
    latin: latinBold,
    'latin-ext': latinExtBold,
    vietnamese: vietnameseBold,
    cyrillic: cyrillicBold,
    'cyrillic-ext': cyrillicExtBold,
    greek: greekBold,
    'greek-ext': greekExtBold,
  },
  italic: {
    latin: latinItalic,
    'latin-ext': latinExtItalic,
    vietnamese: vietnameseItalic,
    cyrillic: cyrillicItalic,
    'cyrillic-ext': cyrillicExtItalic,
    greek: greekItalic,
    'greek-ext': greekExtItalic,
  },
}

const facesOf = (files: Record<Script, string>) =>
  SCRIPTS.map((script) => ({ url: files[script], 'unicode-range': ranges[script].split(',') }))

/** Every label font's files, as a style's `font-faces` takes them. */
export const LABEL_FONT_FACES: FontFacesSpecification = {
  [LABEL_FONT.regular]: facesOf(FILES.regular),
  [LABEL_FONT.bold]: facesOf(FILES.bold),
  [LABEL_FONT.italic]: facesOf(FILES.italic),
}

/** The style with its labels drawn in Inter; whatever else it declares stays. */
export function withLabelFonts(style: StyleSpecification): StyleSpecification {
  return { ...style, 'font-faces': { ...style['font-faces'], ...LABEL_FONT_FACES } }
}
