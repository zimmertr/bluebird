import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { CardWords, FactsLine, FinePrint, MapCardLink, PendingBar, SectionLine, WidestName } from './MapCardText'
import { render } from '../testSupport/render'
import { cardText } from '../testSupport/shownText'
import { CARD_TEXT } from '../styles'
import { SLOPE_BANDS } from '../utils/slopeAngle'
import { FINE_COLOR, INK_COLOR, LABEL_COLOR } from '../utils/popup/popupChrome'

const draw = (ui: ReactElement) => render(ui).container
const first = (ui: ReactElement) => draw(ui).firstElementChild as HTMLElement

// A link reads in the colour of the text around it, as the table's numbers do
// (TJ, 2026-10-16, #740). Its underline is `map.css`'s, on the attribute,
// which answers a hover and a touch screen (#786).
describe('MapCardLink', () => {
  it('takes the colour around it, for the stylesheet to underline, and opens a new tab with no handle back', () => {
    const link = first(<MapCardLink href="https://example.com/?a=1&b=2">3.2</MapCardLink>)
    expect(link.className).toBe('text-inherit')
    expect(link.hasAttribute('data-popup-link')).toBe(true)
    expect(link.getAttribute('href')).toBe('https://example.com/?a=1&b=2')
    expect([link.getAttribute('target'), link.getAttribute('rel')]).toEqual(['_blank', 'noopener noreferrer'])
  })
})

// A value on its way stands as a bar as wide as the widest answer it can take
// (TJ, 2026-11-04), so the card does not widen when the answer lands.
describe('PendingBar', () => {
  it('is a bar hidden from a screen reader, as wide as it is told in characters', () => {
    const bar = first(<PendingBar ch={8} />)
    expect(bar.getAttribute('aria-hidden')).toBe('true')
    expect(bar.hasAttribute('data-pending')).toBe(true)
    expect(bar.style.width).toBe('8ch')
    expect(bar.textContent).toBe('')
  })

  // A bar whose room something else keeps, a name in `WidestName`'s cell.
  it('is 3.5em with no width given', () => {
    expect(first(<PendingBar ch={null} />).style.width).toBe('3.5em')
  })

  it('stands wherever a card would say the words', () => {
    expect(draw(<CardWords text="151 in" />).textContent).toBe('151 in')
    expect(first(<CardWords text={{ pendingCh: 22 }} />).style.width).toBe('22ch')
  })
})

// A section's line (TJ, 2026-11-03, the design lab's mockup 1): the key
// semibold in the ink, the value regular in the label's grey, in tabular
// figures. A grey key over a dark value read as inverted.
describe('SectionLine', () => {
  it('sets the key semibold in the ink and the value regular in the grey', () => {
    const line = first(<SectionLine row={{ label: 'Size', value: '10 acres' }} />)
    expect(line.textContent).toBe('Size: 10 acres')
    const [key, value] = line.querySelectorAll('span')
    expect([key.textContent, key.className, key.style.color]).toEqual(['Size', CARD_TEXT.bold, INK_COLOR])
    expect([value.textContent, value.className, value.style.color]).toEqual(['10 acres', CARD_TEXT.value, LABEL_COLOR])
  })

  it('links the value alone, in its grey, and nothing with nowhere to go', () => {
    const { container } = render(<SectionLine row={{ label: 'Forecast', value: 'Northwest', href: 'https://example.com/' }} />)
    const links = container.querySelectorAll('a')
    expect([...links].map((a) => a.textContent)).toEqual(['Northwest'])
    expect(links[0].querySelector('span')!.style.color).toBe(LABEL_COLOR)
    expect(draw(<SectionLine row={{ label: 'Forecast', value: 'Northwest', href: null }} />).querySelector('a')).toBeNull()
  })

  it('says a line with no key as it is', () => {
    expect(first(<SectionLine row="Snow data did not load." />).outerHTML).toBe('<div>Snow data did not load.</div>')
  })
})

// One italic line in the fine ink with only its name semibold (TJ, PR 1048,
// 2026-12-11; record 0391).
describe('FinePrint', () => {
  it('names the source and when it measured', () => {
    const line = first(<FinePrint source="NEXRAD radar" when="10 min ago" />)
    expect(line.textContent).toBe('NEXRAD radar: 10 min ago')
    expect(line.className).toBe(CARD_TEXT.fine)
    expect(line.style.color).toBe(FINE_COLOR)
    const name = line.firstElementChild!
    expect([name.textContent, name.className]).toEqual(['NEXRAD radar:', CARD_TEXT.bold])
  })

  it('links the source where it has a page', () => {
    const links = draw(<FinePrint source="avalanche.org" href="https://avalanche.org" when="today" />).querySelectorAll('a')
    expect([...links].map((a) => [a.textContent, a.getAttribute('href')])).toEqual([['avalanche.org', 'https://avalanche.org']])
  })
})

// A name that changes while its card is open keeps the card one width (#752):
// every name it can take stands in one grid cell, and only the shown one is
// seen or read.
describe('WidestName', () => {
  const NAMES = ['No radar echo', 'Moderate precipitation', 'Very heavy precipitation']

  it('shows one name and keeps the rest in the same cell, unseen and unread', () => {
    const name = first(<WidestName shown="No radar echo" every={NAMES} />)
    expect(name.className).toBe('inline-grid')
    const cells = [...name.children] as HTMLElement[]
    expect(cells.map((c) => c.textContent)).toEqual(NAMES)
    expect(cells.every((c) => c.className.split(' ').includes('[grid-area:1/1]'))).toBe(true)
    expect(cells.map((c) => c.className.split(' ').includes('invisible'))).toEqual([false, true, true])
    expect(cells.map((c) => c.getAttribute('aria-hidden'))).toEqual([null, 'true', 'true'])
  })

  it('holds a name not in the list as well as one in it, and one still on its way', () => {
    expect([...first(<WidestName shown="Glacier" every={NAMES} />).children].map((c) => c.textContent)).toEqual(['Glacier', ...NAMES])
    expect(first(<WidestName shown={{ pendingCh: null }} every={NAMES} />).querySelector<HTMLElement>('[data-pending]')!.style.width).toBe('3.5em')
  })
})

// The facts under a place's name, parted by space alone since record 0366,
// which a screen reader hears.
describe('FactsLine', () => {
  const FACTS = [
    { kind: 'word', text: 'Trailhead' },
    { kind: 'number', text: '3,120 ft' },
    { kind: 'slope', swatch: SLOPE_BANDS[2].color, angle: '33°', toward: 'NW' },
  ] as const

  it('parts the type, the elevation and the slope by space, on one line cut with an ellipsis', () => {
    const line = first(<FactsLine facts={FACTS} />)
    expect(cardText(line)).toBe('Trailhead 3,120 ft 33° NW')
    expect(line.className).toBe('truncate')
  })

  it("keys a slope by a swatch of its band's colour, which a screen reader skips", () => {
    const swatch = first(<FactsLine facts={FACTS} />).querySelector<HTMLElement>('[aria-hidden="true"]')!
    expect(swatch.className).toBe(CARD_TEXT.swatch)
    expect(swatch.style.background).not.toBe('')
    const flat = draw(<FactsLine facts={[{ kind: 'slope', swatch: null, angle: '0°', toward: null }]} />)
    expect(flat.textContent).toBe('0°')
    expect(flat.querySelector('[aria-hidden]')).toBeNull()
  })

  it('stands a bar for a fact on its way', () => {
    expect(draw(<FactsLine facts={[{ kind: 'pending', ch: 8 }]} />).querySelector<HTMLElement>('[data-pending]')!.style.width).toBe('8ch')
  })
})
