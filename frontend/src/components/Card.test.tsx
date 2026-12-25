import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import Card, { CardSection } from './Card'
import { render } from '../testSupport/render'
import { CHEVRON } from '../iconPaths'
import { CARD, CARD_SECTION, TEXT } from '../styles'
import { CARD_FOLD_ATTR } from '../utils/popup/popupChrome'

// The one card (#1067): the controls card and every card on the map are drawn
// by it, so what is pinned here holds for both. What each puts in it is
// `ControlPanel.test.tsx`'s and `MapCard.test.tsx`'s.

describe('Card', () => {
  const parts = (el: HTMLElement) => [...el.firstElementChild!.children] as HTMLElement[]

  it('stands its head band over its body and its body over its foot', () => {
    const { container } = render(
      <Card head={{ children: 'Head' }} body={{ children: 'Body' }} foot={{ children: 'Foot' }}>
        <i>Grip</i>
      </Card>,
    )
    expect(parts(container).map((el) => el.textContent)).toEqual(['Head', 'Body', 'Foot', 'Grip'])
    expect(parts(container)[0].className).toBe(CARD.head)
    expect(parts(container)[2].className).toBe(CARD.foot)
  })

  // A card with nothing under its band is rounded at every corner, with no
  // rule or shadow under it, which read as a square foot hanging off the card
  // (TJ, 2026-11-04).
  it('rounds its band at every corner where nothing stands under it', () => {
    const { container } = render(<Card head={{ children: 'Head' }} />)
    const band = parts(container)[0].className.split(' ')
    expect(band).toEqual(CARD.headAlone.split(' '))
    expect(band).toEqual(expect.arrayContaining(['bg-heading-band', 'rounded-xl']))
    expect(band).not.toContain('border-b')
  })

  it("wears a caller's foot in place of its own, for a phone's sheet", () => {
    const { container } = render(<Card foot={{ role: 'sheet-foot', className: 'flex-shrink-0', children: 'Foot' }} />)
    expect(parts(container)[0].className).toBe('sheet-foot flex-shrink-0')
  })

  // A shut part keeps what it holds, out of sight and out of the tab order.
  it('keeps a shut part mounted, hidden and inert', () => {
    const { container } = render(<Card body={{ shut: true, className: 'px-4', children: <button type="button">Go</button> }} />)
    const [body] = parts(container)
    expect(body.className).toBe('hidden')
    expect(body.hasAttribute('inert')).toBe(true)
    expect(body.querySelector('button')).not.toBeNull()
  })
})

describe('CardSection', () => {
  const section = (over: Partial<Parameters<typeof CardSection>[0]> = {}) => (
    <CardSection name="Forecast" open onToggle={() => {}} frame={{}} {...over}>
      <p>rows</p>
    </CardSection>
  )
  const beside = { foldKey: 'forecast', fill: 'var(--popup-band)' }

  // The controls card's heading holds nothing that presses on its own.
  it('is one button across the heading with nothing beside the name', async () => {
    const onToggle = vi.fn()
    const { user } = render(section({ headingId: 'h', bodyId: 'b', onToggle }))
    const button = screen.getByRole('button', { name: 'Forecast', expanded: true })
    expect(button.className).toBe(CARD_SECTION.head)
    expect(button.getAttribute('aria-controls')).toBe('b')
    expect(screen.getByRole('heading', { level: 2 }).id).toBe('h')
    expect(document.getElementById('b')!.textContent).toBe('rows')
    await user.click(button)
    expect(onToggle).toHaveBeenCalledOnce()
  })

  // A button in a button is no markup at all, so a map card's fold is a button
  // of its own, whose press covers the row (record 0420).
  it('folds by a button of its own where an (i) stands beside the name', async () => {
    const onToggle = vi.fn()
    const { user, container } = render(section({ onToggle, beside: { ...beside, info: <button type="button">i</button> } }))
    const fold = screen.getByRole('button', { name: 'Forecast', expanded: true })
    expect(fold.className).toBe(CARD_SECTION.press)
    expect(fold.getAttribute(CARD_FOLD_ATTR)).toBe('forecast')
    expect(fold.getAttribute('type')).toBe('button')
    expect(fold.querySelector('button')).toBeNull()
    expect(container.querySelectorAll('button')).toHaveLength(2)
    await user.click(fold)
    expect(onToggle).toHaveBeenCalledOnce()
  })

  // A key and its value (records 0383 and 0387), on both cards' headings.
  it('reads the name semibold and its value after a colon, and no colon without one', () => {
    for (const besides of [undefined, beside]) {
      const { container, unmount } = render(section({ value: <span className={TEXT.caption}>NOAA GFS</span>, beside: besides }))
      const name = container.querySelector(`span[class="${CARD_SECTION.name}"]`)!
      expect(name.textContent).toBe('Forecast:')
      expect(name.parentElement!.textContent).toBe('Forecast: NOAA GFS')
      unmount()
      const bare = render(section({ beside: besides }))
      expect(bare.container.querySelector(`span[class="${CARD_SECTION.name}"]`)!.textContent).toBe('Forecast')
      bare.unmount()
    }
  })

  // The band runs through the body's sides to the card's edges (record 0416).
  it("draws a map card's heading on its band, edge to edge, in the order its parts are read", () => {
    const { container } = render(
      section({ beside: { ...beside, lead: <i>!</i>, info: <b>i</b> } }),
    )
    const head = container.firstElementChild as HTMLElement
    expect(head.className).toBe(`${CARD_SECTION.held} ${CARD_SECTION.bleed} ${CARD_SECTION.rowOpen} ${CARD.narrowBleed}`)
    expect(head.style.background).toBe('var(--popup-band)')
    expect([...head.children].map((el) => el.tagName)).toEqual(['I', 'DIV', 'B', 'BUTTON'])
  })

  // A long reading wraps to a second line while the section is open and keeps
  // one line, cut, while it is folded (TJ, 2026-12-25).
  it("wraps an open heading's reading and keeps a folded one to a line", () => {
    const head = (open: boolean) => {
      const { container, unmount } = render(section({ open, beside, value: 'Snoqualmie Pass Area Closure' }))
      const row = container.firstElementChild as HTMLElement
      const classes = [row.className, row.querySelector('div')!.className]
      unmount()
      return classes
    }
    expect(head(true)).toEqual([`${CARD_SECTION.held} ${CARD_SECTION.bleed} ${CARD_SECTION.rowOpen} ${CARD.narrowBleed}`, `${CARD_SECTION.readingOpen} flex-1`])
    expect(head(false)).toEqual([`${CARD_SECTION.held} ${CARD_SECTION.bleed} ${CARD_SECTION.row} ${CARD.narrowBleed}`, `${CARD_SECTION.reading} flex-1`])
  })

  // Up says open and down says shut, as every dropdown's chevron does.
  it('points its chevron up while open and down while folded', () => {
    const points = (open: boolean) => {
      const { container, unmount } = render(section({ open }))
      const drawn = container.querySelector('polyline')!.getAttribute('points')
      unmount()
      return drawn
    }
    expect([points(true), points(false)]).toEqual([CHEVRON.up, CHEVRON.down])
  })
})
