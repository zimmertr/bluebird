import { describe, expect, it } from 'vitest'
import { within } from '@testing-library/react'
import MapCard from './MapCard'
import { cardHandlers, pointer } from '../testSupport/domPopup'
import { resultRow } from '../testSupport/fixtures'
import { render } from '../testSupport/render'
import { cardText, shownText } from '../testSupport/shownText'
import { GRIP, WARNING_BADGE } from '../iconPaths'
import {
  CARD,
  CARD_ACTION,
  CARD_BODY_END,
  CARD_RESIZE,
  CARD_SECTION,
  CARD_TEXT,
  CARD_TITLE_NAME,
  CARD_TITLE_ROW,
  ICON_FRAMED,
  SWATCH_LEVELS,
  TYPE_DESK,
} from '../styles'
import { type CardSubject, type CardView, FORECAST_SECTION, SCORE_SECTION, cardModel } from '../utils/destinationCard'
import type { PointSection } from '../utils/pointReadout'
import {
  CARD_FOLD_ATTR,
  CARD_RESIZE_ATTR,
  HEADER_ICON_COLOR,
  POPUP_BODY_ATTR,
  POPUP_MIN_WIDTH_PX,
  SECTION_BAND_COLOR,
  SECTION_BODY_ATTR,
  SECTION_HEAD_ATTR,
  WARNING_COLOR,
} from '../utils/popup/popupChrome'
import { displayedColumns } from '../utils/tableColumns'

// The card every place on the map opens, as a page holds it. What it says is
// `cardModel`'s (`destinationCard.test.ts`); this is how it says it.

const PEAK: CardSubject = {
  kind: 'label',
  poi: { name: 'Mount Rainier', kind: 'volcano', lat: 46.8529, lon: -121.7604, elevationFt: 14410 },
}
const RANKED: CardSubject = { kind: 'ranked', row: resultRow(), rank: 3 }
const COLUMNS = displayedColumns(false, 'precip_total_in')

const FIRE: PointSection = {
  kind: 'fire',
  layer: 'Active wildfire',
  warning: true,
  title: 'Bolt Creek',
  link: { href: 'https://nifc.example/?a=1&b=2', label: 'View on NIFC map' },
  source: 'NIFC',
  rows: [
    { label: 'Distance', value: '3.2 mi NW' },
    { label: 'Size', value: '10 acres' },
  ],
  when: 'Jul 17, 2026, 5:00 AM',
}
const CLOSURE: PointSection = {
  kind: 'closure-area',
  layer: 'Area closure',
  warning: true,
  title: 'Probe Fire Closure',
  warn: 'Safety Closure',
  source: 'US Forest Service',
  rows: [{ label: 'Forest', value: 'Columbia River Gorge NSA' }],
}
const RADAR: PointSection = {
  kind: 'radar',
  layer: 'Rain radar',
  title: 'Light precipitation',
  source: 'NEXRAD radar',
  rows: [{ label: 'Rate', value: '~0.02 in/h' }],
  when: '10 min ago',
}

function stand(subject: CardSubject, view: CardView = {}) {
  const handlers = cardHandlers()
  const { container, user } = render(<MapCard model={cardModel(subject, view)} handlers={handlers} />)
  const card = container.firstElementChild as HTMLElement
  const find = (attr: string) => card.querySelector<HTMLElement>(`[${attr}]`)
  const head = (key: string) => find(`${CARD_FOLD_ATTR}="${key}"`)!.closest<HTMLElement>(`[${SECTION_HEAD_ATTR}]`)!
  return {
    handlers,
    user,
    card,
    body: find(POPUP_BODY_ATTR),
    handle: find(CARD_RESIZE_ATTR)!,
    head,
    fold: (key: string) => find(`${CARD_FOLD_ATTR}="${key}"`)!,
    section: (key: string) => find(`${SECTION_BODY_ATTR}="${key}"`)!,
  }
}

describe("a map card's head", () => {
  // The title row starts at the ×'s own inset, and the link and the button each
  // keep the ×'s height, with the name's first line padded to its centre, so
  // all four share a centre line (TJ, 2026-11-04; record 0483).
  it("is the controls card's band, with a lane kept for the close button", () => {
    const { card } = stand(PEAK)
    const band = card.firstElementChild as HTMLElement
    expect(band.className.startsWith(CARD.headAlone)).toBe(true)
    expect(band.className.split(' ')).toContain('pr-(--popup-close-lane)')
    const row = band.firstElementChild!
    expect(row.querySelector('strong')!.className.startsWith(CARD_TITLE_NAME)).toBe(true)
    for (const slot of [...row.children].slice(1)) expect(slot.className.startsWith(CARD_TITLE_ROW)).toBe(true)
    const over = stand(PEAK, { sections: [RADAR] })
    expect((over.card.firstElementChild as HTMLElement).className.startsWith(CARD.head)).toBe(true)
  })

  // A name too long for the card takes a second line and then ends in an
  // ellipsis, and gives way before the button or the link do (record 0483).
  it('wraps a long name onto a second line, then cuts it', () => {
    const name = 'Taumatawhakatangihangakōauauotamateapōkaiwhenuakitānatahu'
    const { card } = stand({ kind: 'ranked', rank: 1, row: resultRow({ name }) })
    const title = card.querySelector('strong')!
    expect(title.textContent).toBe(`#1 ${name}`)
    expect(title.className.split(' ')).toEqual(expect.arrayContaining(['min-w-0', 'line-clamp-2', '[overflow-wrap:anywhere]']))
    expect(card.querySelectorAll('strong')).toHaveLength(1)
  })

  // The glyph shows no site, so its link's name says which (#738), and it
  // rests in the glyph grey that takes the accent under a pointer.
  it('links out beside the name, named for a screen reader', () => {
    const link = within(stand(PEAK).card).getByRole('link', { name: 'View on Peakbagger' })
    expect(link.hasAttribute('data-popup-glyph')).toBe(true)
    expect(link.style.color).toBe(HEADER_ICON_COLOR)
    expect(link.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  // The coordinates alone, then the facts (#832). The pair is the link and the
  // elevation is not (#712): a place is what a reader takes elsewhere.
  it('stands the coordinates on a line of their own, linked, over the facts', () => {
    const { card } = stand(PEAK, { mapZoom: 13 })
    const pair = within(card).getByRole('link', { name: '46.85290, -121.76040' })
    expect(pair.getAttribute('href')).toBe('https://caltopo.com/map.html#ll=46.85290,-121.76040&z=14')
    expect(cardText(pair.parentElement!)).toBe('46.85290, -121.76040')
    expect(pair.parentElement!.className).toBe('truncate')
    expect(cardText(pair.parentElement!.nextElementSibling!)).toBe('Peak 14,410 ft')
  })
})

// The card's one action stands in its title row, left of the ×, where it had a
// foot of its own under the body (TJ, 2026-11-04, the lab's treatment 6).
describe("a map card's button", () => {
  it('reads a word, is named for the whole phrase, and says it was pressed', async () => {
    for (const [added, name, word] of [
      [false, 'Add to analysis', 'Add'],
      [true, 'Remove from analysis', 'Remove'],
    ] as const) {
      const { card, handlers, user } = stand(PEAK, { added })
      const button = within(card).getByRole('button', { name })
      expect(button.textContent).toBe(word)
      expect(button.getAttribute('type')).toBe('button')
      await user.click(button)
      expect(handlers.onAction).toHaveBeenCalledOnce()
    }
  })

  // One width for both words, so a press on Add that turns the card's button
  // into Remove moves nothing (TJ, 2026-11-04), and a colour each (record 0444).
  it('wears its own colour at one width, whichever word it says', () => {
    const worn = [false, true].map((added) => stand(PEAK, { added }).card.querySelector('button')!.className)
    expect(worn).toEqual([CARD_ACTION.add, CARD_ACTION.remove])
    for (const look of worn) expect(look.split(' ')).toContain('w-16')
  })

  it('stands at the end of the title row, after the name and its link, clear of the ×', () => {
    const { card } = stand(PEAK, { sections: [RADAR] })
    const slot = card.querySelector('button')!.parentElement!
    const row = slot.parentElement!
    expect([...row.children].map((el) => el.tagName)).toEqual(['STRONG', 'SPAN', 'SPAN'])
    expect(row.children[1].firstElementChild!.tagName).toBe('A')
    expect(row.lastElementChild).toBe(slot)
    expect(slot.className.split(' ')).toEqual(expect.arrayContaining(['ml-auto', 'mr-(--popup-action-clear)']))
  })

  it('is on no card with nothing to add or remove', () => {
    expect(stand(RANKED, { columns: COLUMNS }).card.querySelector(`button:not([${CARD_FOLD_ATTR}])`)).toBeNull()
  })
})

describe("a map card's box", () => {
  // A card is as wide as its widest line (TJ, 2026-11-04): MapLibre's popup
  // shrinks to its content under the max width its opener sets, so the card
  // sets no width of its own, only the floor every card keeps.
  it('sets the floor on its root and no width under it, at the desk sizes on a phone too', () => {
    const { card } = stand(RANKED, { columns: COLUMNS, sections: [FIRE, RADAR] })
    expect(card.style.minWidth).toBe(`${POPUP_MIN_WIDTH_PX}px`)
    for (const el of [card, ...card.querySelectorAll<HTMLElement>('*')]) expect(el.style.width).toBe('')
    expect(card.className.split(' ')).toEqual(expect.arrayContaining([...TYPE_DESK.split(' '), CARD_TEXT.card]))
  })

  // The body ends the card, its end the grip's own height, unless a foot does.
  it("keeps the grip's height clear under the body, and none over a foot", () => {
    const { body } = stand(PEAK, { sections: [RADAR] })
    expect(body!.className.split(' ')).toEqual(expect.arrayContaining([CARD.side, CARD.narrow, ...CARD_BODY_END.split(' ')]))
    const footed = stand(RANKED, { columns: COLUMNS, analyzedAtMs: Date.UTC(2026, 10, 3, 21, 36) })
    for (const end of CARD_BODY_END.split(' ')) expect(footed.body!.className.split(' ')).not.toContain(end)
  })

  it('is its band and its handle alone with nothing to say of its point', () => {
    const { card, body, handle } = stand(PEAK)
    expect(body).toBeNull()
    expect([...card.children]).toHaveLength(2)
    expect(card.lastElementChild).toBe(handle)
  })

  // The card's foot since record 0366, under the sections and outside their
  // scroll, so folding either leaves it standing.
  it('says when the report was analyzed in a foot under the body', () => {
    const { body } = stand(RANKED, { columns: COLUMNS, analyzedAtMs: Date.UTC(2026, 10, 3, 21, 36) })
    const foot = body!.nextElementSibling as HTMLElement
    expect(foot.className.startsWith(CARD.foot)).toBe(true)
    expect(foot.textContent).toMatch(/^Analyzed: .*2026/)
    expect(cardText(stand(RANKED, { columns: COLUMNS }).card)).not.toContain('Analyzed')
  })
})

// Every card ends on its resize handle (TJ, 2026-11-03): a pointer-only grip
// in the bottom-right corner, out of the tab order.
describe("a map card's resize handle", () => {
  it("is the last thing in the card, pinned to its corner outside the body's scroll", () => {
    const { card, body, handle } = stand(PEAK, { sections: [RADAR] })
    expect(card.className.split(' ')).toContain('relative')
    expect(card.lastElementChild).toBe(handle)
    expect(body!.contains(handle)).toBe(false)
    expect(handle.className).toBe(CARD_RESIZE)
    expect(CARD_RESIZE.split(' ')).toEqual(expect.arrayContaining(['absolute', 'bottom-0', 'right-0', 'items-end', 'justify-end']))
  })

  // A name would be a new string for a control the keyboard cannot work, and a
  // keyboard reader has the body's scroll.
  it('is hidden from a screen reader, named nothing, never focused, and hands its press on', () => {
    const { handle, handlers } = stand(PEAK)
    expect([handle.tagName, handle.getAttribute('aria-hidden'), handle.textContent]).toEqual(['SPAN', 'true', ''])
    expect(handle.hasAttribute('aria-label') || handle.hasAttribute('tabindex')).toBe(false)
    pointer(handle, 'pointerdown')
    expect(handlers.onResizeDown).toHaveBeenCalledOnce()
  })

  it('draws the grip in the glyph grey that takes the accent under a pointer', () => {
    const { handle } = stand(PEAK)
    expect(handle.hasAttribute('data-popup-glyph')).toBe(true)
    expect(handle.style.color).toBe(HEADER_ICON_COLOR)
    expect([...handle.querySelectorAll('line')].map((l) => ['x1', 'y1', 'x2', 'y2'].map((a) => Number(l.getAttribute(a))))).toEqual(
      GRIP.lines.map(({ x1, y1, x2, y2 }) => [x1, y1, x2, y2]),
    )
  })
})

// Every card is one stack of sections (#832, TJ 2026-11-03), each folding on
// its chevron.
describe("a map card's sections", () => {
  it("opens each on its layer's word and its reading, its lines under it, its source and time at its foot", () => {
    const { head, section } = stand(PEAK, { sections: [RADAR] })
    expect(cardText(head('radar'))).toBe('Rain radar: Light precipitation')
    expect(cardText(section('radar'))).toBe('Rate: ~0.02 in/hNEXRAD radar: 10 min ago')
  })

  // A section that holds a failure has no time to give.
  it('leaves the fine print off a section with no time', () => {
    expect(cardText(stand(PEAK, { sections: [{ ...RADAR, when: undefined }] }).card)).not.toContain('NEXRAD radar')
  })

  // The gap between two sections is the stack's, and nothing rules them off.
  it('stacks them in the order given, parted by the stack\'s own gap', () => {
    const { body } = stand(PEAK, { sections: [FIRE, CLOSURE, RADAR] })
    expect(body!.className).toContain(CARD_SECTION.stack)
    expect([...body!.children].map((el) => el.querySelector(`[${CARD_FOLD_ATTR}]`)!.getAttribute(CARD_FOLD_ATTR))).toEqual([
      'fire',
      'closure-area',
      'radar',
    ])
  })

  // A warning takes an amber edge on the plain band (record 0483) and stands
  // the table's own mark in a slot of fixed width before the layer's word, so
  // a name cut short never moves it. The radar is weather, with no edge.
  it('edges a warning in amber behind the warning mark, and nothing else', () => {
    const { head } = stand(PEAK, { sections: [FIRE, RADAR] })
    expect(head('fire').style.background).toBe(SECTION_BAND_COLOR)
    expect(head('fire').className).toContain(CARD_SECTION.warned)
    expect(head('radar').className).not.toContain(CARD_SECTION.warned)
    const mark = head('fire').firstElementChild!
    expect(mark.className).toBe(SWATCH_LEVELS.badgeAlone)
    expect(mark.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(mark.querySelector('path')!.getAttribute('fill')).toBe(WARNING_BADGE.fill)
    expect(head('radar').style.background).toBe(SECTION_BAND_COLOR)
    expect(head('radar').querySelector('path')).toBeNull()
  })

  // The table's badge, so a level wears one mark wherever it is said (#1062).
  it("heads an avalanche danger with its level's badge in place of the warning mark", () => {
    const danger = (level: 2 | 4): PointSection => ({
      kind: 'avalanche',
      layer: 'Avalanche danger',
      title: level === 2 ? 'Moderate' : 'High',
      danger: level,
      ...(level === 4 && { warning: true }),
      source: 'avalanche.org',
      sourceHref: 'https://avalanche.org',
      rows: [],
      when: 'today',
    })
    for (const level of [2, 4] as const) {
      const { head, section } = stand(PEAK, { sections: [danger(level)] })
      const badge = head('avalanche').firstElementChild!
      expect(badge.className).toBe(SWATCH_LEVELS.badgeAlone)
      expect(badge.querySelector('text')!.textContent).toBe(String(level))
      expect(head('avalanche').querySelectorAll('path')).toHaveLength(1)
      // One triangle, in one box, whichever layer warns (#1120).
      if (level === 4) expect(badge.querySelector('path')!.getAttribute('d')).toBe(WARNING_BADGE.d)
      expect(within(section('avalanche')).getByRole('link', { name: 'avalanche.org' }).getAttribute('href')).toBe('https://avalanche.org')
    }
  })

  // The avalanche forecast's page is its Forecast line's link, so no button
  // beside the lines says it again (the maintainer, 2026-12-20).
  it('draws no link-out button for a page one of its lines links to', () => {
    const forecast = 'https://nwac.example/forecast'
    const { section } = stand(PEAK, {
      sections: [
        {
          kind: 'avalanche',
          layer: 'Avalanche danger',
          title: 'Considerable',
          danger: 3,
          warning: true,
          link: { href: forecast, label: 'Open the forecast' },
          source: 'avalanche.org',
          rows: [{ label: 'Forecast', value: 'Northwest Avalanche Center', href: forecast }],
        },
      ],
    })
    const links = within(section('avalanche')).getAllByRole('link')
    expect(links.map((a) => a.textContent)).toEqual(['Northwest Avalanche Center'])
  })

  it("sets a closure's type in the warning amber above its lines", () => {
    const warn = within(stand(PEAK, { sections: [CLOSURE] }).card).getByText('Safety Closure')
    expect(warn.style.color).toBe(WARNING_COLOR)
    expect(warn.className.split(' ')).toEqual(expect.arrayContaining(['truncate', CARD_TEXT.bold]))
    expect(cardText(warn.parentElement!.nextElementSibling!)).toBe('Forest: Columbia River Gorge NSA')
  })

  // On the heading, a press that missed the link folded the section (#1120).
  it('links out at the right of its lines where the thing has a page, and never on the heading', () => {
    const { head, section } = stand(PEAK, { sections: [FIRE, RADAR] })
    expect(within(head('fire')).queryByRole('link')).toBeNull()
    const link = within(section('fire')).getByRole('link', { name: 'View on NIFC map' })
    expect(link.getAttribute('href')).toBe('https://nifc.example/?a=1&b=2')
    expect([link.getAttribute('target'), link.getAttribute('rel')]).toEqual(['_blank', 'noopener noreferrer'])
    expect(link.className).toBe(ICON_FRAMED.link)
    expect(link.previousElementSibling!.textContent).toContain('Size: 10 acres')
    expect(within(section('radar')).queryByRole('link')).toBeNull()
  })

  // A section the forecast player renames keeps its card one width (#752),
  // and every other name gives its end up to an ellipsis.
  it('sizes a heading that can change to the widest of its names', () => {
    const titles = ['Light precipitation', 'Very heavy precipitation', 'No radar echo']
    expect(stand(PEAK, { sections: [{ ...RADAR, titles }] }).head('radar').querySelector('.inline-grid')!.children).toHaveLength(3)
    expect(stand(PEAK, { sections: [RADAR] }).head('radar').querySelector('.inline-grid')).toBeNull()
  })

  // Folded, the body stays in the page at no height, unseen and out of the
  // reading order, so the card keeps its widest section's width.
  it('folds a section to its heading, keeping its body in the page', () => {
    const folds = new Map([['radar', false]])
    const { card, section, fold } = stand(PEAK, { sections: [FIRE, RADAR], folds })
    expect([fold('fire'), fold('radar')].map((f) => f.getAttribute('aria-expanded'))).toEqual(['true', 'false'])
    expect(section('radar').className.split(' ')).toEqual(['invisible', 'h-0', 'overflow-hidden'])
    expect(section('radar').getAttribute('aria-hidden')).toBe('true')
    expect(cardText(card)).toContain('~0.02 in/h')
    expect(shownText(card)).not.toContain('~0.02 in/h')
    expect([section('fire').className, section('fire').getAttribute('aria-hidden')]).toEqual(['', null])
  })

  // Named for the layer, so a screen reader hears the layer and whether it is
  // expanded rather than a word of the app's own.
  it('names each fold for its layer and says which was pressed', async () => {
    const { card, handlers, user } = stand(RANKED, { columns: COLUMNS, sections: [FIRE] })
    await user.click(within(card).getByRole('button', { name: 'Active wildfire' }))
    await user.click(within(card).getByRole('button', { name: 'Forecast' }))
    expect(handlers.onFold.mock.calls).toEqual([['fire'], [FORECAST_SECTION]])
  })

  // The model stands on the heading open or folded (record 0417).
  it('names the model after Forecast, and Forecast alone with none', () => {
    const named = stand(RANKED, { columns: COLUMNS, modelFallbackLabel: 'GFS Seamless' })
    expect(cardText(named.head(FORECAST_SECTION))).toBe('Forecast: GFS Seamless')
    expect(named.section(FORECAST_SECTION).querySelector('table')).not.toBeNull()
    expect(cardText(stand(RANKED, { columns: COLUMNS }).head(FORECAST_SECTION))).toBe('Forecast')
  })
})

describe("a ranked card's score", () => {
  const SCORED: CardSubject = {
    kind: 'ranked',
    rank: 1,
    row: resultRow({ score: 46, score_lost: { visibility: 28, wind: 21, temperature: 5, precipitation: 0, air: null } }),
  }

  // Open, the heading is the score's name alone; folded, the score follows it
  // after a colon, as a section of the controls card reads (record 0417).
  it('says the score after the name while folded', () => {
    const heading = (open: boolean) => cardText(stand(SCORED, { columns: COLUMNS, folds: new Map([[SCORE_SECTION, open]]) }).head(SCORE_SECTION))
    expect([heading(true), heading(false)]).toEqual(['Bluebird score', 'Bluebird score: 46'])
  })

  // The popup it opens stands under the button, so it is handed the button
  // (record 0366).
  it('stands an (i) beside the name, which hands over itself', async () => {
    const { card, head, handlers, user } = stand(SCORED, { columns: COLUMNS })
    const info = within(card).getByRole('button', { name: 'About the Bluebird score' })
    expect(head(SCORE_SECTION).contains(info)).toBe(true)
    expect(info.className).toContain(CARD_SECTION.over)
    await user.click(info)
    expect(handlers.onScoreInfo).toHaveBeenCalledExactlyOnceWith(info)
    expect(handlers.onFold).not.toHaveBeenCalled()
  })
})

// OSM, NIFC and the Forest Service supply names and addresses: third-party
// text, which the card draws as text. A link's href is an attribute, where a
// quote mark would end the value and what follows it become markup (#621).
describe('a map card given markup', () => {
  const QUOTED = 'x"><b>probe</b><i x="'

  it('draws it as text, and keeps it inside its link', () => {
    const { card } = stand(
      { kind: 'ranked', rank: 1, row: resultRow({ name: '<img src=x> "&', type: 'city', osm_id: QUOTED }) },
      {
        columns: COLUMNS,
        sections: [{ ...FIRE, title: QUOTED, warn: QUOTED, link: { href: `https://nifc.example/${QUOTED}`, label: 'View' }, rows: [{ label: 'Name', value: QUOTED }] }],
      },
    )
    expect(card.querySelector('strong')!.textContent).toBe('#1 <img src=x> "&')
    expect(card.querySelector('img, b, i')).toBeNull()
    const hrefs = within(card).getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs).toContain(`https://www.openstreetmap.org/${QUOTED}`)
    expect(hrefs).toContain(`https://nifc.example/${QUOTED}`)
  })

  it('opens every link in a new tab, with no window handle back', () => {
    const { card } = stand(RANKED, { columns: COLUMNS, sections: [FIRE] })
    const links = within(card).getAllByRole('link')
    expect(links.length).toBeGreaterThan(3)
    for (const link of links) expect([link.getAttribute('target'), link.getAttribute('rel')]).toEqual(['_blank', 'noopener noreferrer'])
  })
})
