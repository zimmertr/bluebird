import { describe, expect, it } from 'vitest'
// @ts-expect-error node builtin, untyped in this project
import { readFileSync } from 'fs'
// @ts-expect-error node builtin, untyped in this project
import { dirname, join } from 'path'
// @ts-expect-error node builtin, untyped in this project
import { fileURLToPath } from 'url'

// `public/viewport.js` takes `viewport-fit=cover` back off the app's page on
// Android before the first layout (#837; record 0262): a classic script
// outside the bundle, so this test runs it with stand-ins for the browser,
// the way theme.test.ts runs theme.js.
const __dirname = dirname(fileURLToPath(import.meta.url))
const repoFile = (...parts: string[]) => join(__dirname, '..', ...parts)
const script = readFileSync(repoFile('public', 'viewport.js'), 'utf-8')
const html = readFileSync(repoFile('index.html'), 'utf-8')
const CONTENT = html.match(/<meta name="viewport" content="([^"]+)"/)![1]

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const FIREFOX_ANDROID = 'Mozilla/5.0 (Android 15; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0'
const CHROME_ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
// iPadOS asks for desktop pages, so it names itself a Mac; its touch points tell it apart.
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const DESK = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

// The properties the script set on the root's style, by the last run.
let rootStyle: Record<string, string> = {}

function run(userAgent: string, maxTouchPoints = 0): string {
  let content = CONTENT
  rootStyle = {}
  const meta = { getAttribute: () => content, setAttribute: (_: string, value: string) => (content = value) }
  const doc = {
    querySelector: (selector: string) => (selector === 'meta[name="viewport"]' ? meta : null),
    documentElement: { style: { setProperty: (name: string, value: string) => (rootStyle[name] = value) } },
  }
  new Function('navigator', 'document', script)({ userAgent, maxTouchPoints }, doc)
  return content
}

describe('the viewport on Android (#837) and iOS', () => {
  it('asks for the whole screen in the page itself, for an iPhone', () => {
    expect(CONTENT).toContain('viewport-fit=cover')
  })

  it('takes cover off on Android and leaves every other part', () => {
    for (const ua of [FIREFOX_ANDROID, CHROME_ANDROID]) {
      expect(run(ua)).toBe(CONTENT.replace(', viewport-fit=cover', ''))
      expect(run(ua)).toContain('width=device-width')
    }
  })

  it('leaves a desk as the page says', () => {
    expect(run(DESK)).toBe(CONTENT)
    expect(rootStyle).toEqual({})
    // A Mac with no touch screen is a desk, not an iPad.
    expect(run(DESK, 0)).toBe(CONTENT)
  })

  // iOS zooms the page into a field whose text is under 16px, and a phone's
  // fields read 14px (record 0459). maximum-scale stops the zoom on an iPhone
  // and an iPad, which says it is a Mac with a touch screen, while a pinch
  // still zooms there; Android never gets it, since it would stop the pinch
  // (record 0461).
  it('stops the zoom into a field on an iPhone and an iPad alone', () => {
    expect(run(IPHONE)).toBe(`${CONTENT}, maximum-scale=1`)
    expect(rootStyle).toEqual({})
    expect(run(IPAD, 5)).toBe(`${CONTENT}, maximum-scale=1`)
    for (const ua of [FIREFOX_ANDROID, CHROME_ANDROID]) expect(run(ua)).not.toContain('maximum-scale')
  })

  // Firefox for Android 150 and later reports its navigation bar as a bottom
  // inset even without cover (Mozilla bugs 2057232, 2073972), so the script
  // also zeroes the four insets every surface reads (record 0371).
  it('zeroes every inset on Android', () => {
    for (const ua of [FIREFOX_ANDROID, CHROME_ANDROID]) {
      run(ua)
      expect(rootStyle).toEqual({ '--safe-top': '0px', '--safe-right': '0px', '--safe-bottom': '0px', '--safe-left': '0px' })
    }
  })

  // Small and classic, because it blocks the parse; right under the tag it
  // edits, so no layout can read the tag before it does.
  it('runs right under the viewport tag, small, with no module syntax', () => {
    expect(script.length).toBeLessThan(1000)
    expect(script).not.toMatch(/\b(import|export)\b/)
    const meta = html.indexOf('<meta name="viewport"')
    const at = html.indexOf('<script src="/viewport.js"></script>')
    expect(at).toBeGreaterThan(meta)
    expect(html.slice(meta, at)).not.toMatch(/<(link|style|script)\b/)
    expect(at).toBeLessThan(html.indexOf('<script type="module"'))
  })
})
