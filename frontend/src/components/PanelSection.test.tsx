import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import PanelSection from './PanelSection'
import { render } from '../testSupport/render'
import { CARD_SECTION, TEXT } from '../styles'

// One of the controls' three sections under its heading (#825; record 0363):
// plain on a phone, and in a desk's card a button that opens the section and
// collapses it to a line saying what it is set to.
describe('PanelSection', () => {
  it('is a heading over its controls where it is handed no fold', () => {
    render(
      <PanelSection data-tour="forecast" heading="Forecast" summary="Current, NOAA GFS">
        <input aria-label="Model" />
      </PanelSection>,
    )
    const heading = screen.getByRole('heading', { name: 'Forecast' })
    expect(heading.className).toBe(`${TEXT.section} mb-2.5`)
    expect(heading.closest('section')?.getAttribute('data-tour')).toBe('forecast')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText('Current, NOAA GFS')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Model' })).toBeTruthy()
  })

  it('collapses to its summary line under a heading that opens it', async () => {
    const onToggle = vi.fn()
    const { user } = render(
      <PanelSection data-tour="forecast" heading="Forecast" summary="Current, NOAA GFS" fold={{ open: false, onToggle }}>
        <input aria-label="Model" />
      </PanelSection>,
    )
    const head = screen.getByRole('button', { name: 'Forecast Current, NOAA GFS' })
    expect(head.getAttribute('aria-expanded')).toBe('false')
    expect(head.className).toBe(CARD_SECTION.head)
    expect(head.parentElement?.tagName).toBe('H2')
    // The controls stay mounted, hidden, under the id the button names.
    const body = document.getElementById(head.getAttribute('aria-controls')!)!
    expect(body.className).toBe('hidden')
    expect(body.querySelector('input')).toBeTruthy()
    await user.click(head)
    expect(onToggle).toHaveBeenCalledOnce()
  })

  it('shows its controls and no summary while open', () => {
    render(
      <PanelSection
        data-tour="metrics"
        heading="Metrics"
        summary="AQI · Lowest · 200"
        fold={{ open: true, onToggle: () => {} }}
      >
        <input aria-label="Rows" />
      </PanelSection>,
    )
    const head = screen.getByRole('button', { name: 'Metrics' })
    expect(head.getAttribute('aria-expanded')).toBe('true')
    expect(screen.queryByText('AQI · Lowest · 200')).toBeNull()
    expect(document.getElementById(head.getAttribute('aria-controls')!)?.className).toBe(CARD_SECTION.body)
    expect(screen.getByRole('textbox', { name: 'Rows' })).toBeTruthy()
  })

  // Names fit or shorten (the maintainer, 2026-12-09). jsdom lays nothing
  // out, so the two widths the check compares are stood in for.
  describe('a summary of names', () => {
    afterEach(() => vi.restoreAllMocks())
    const shut = (names: readonly string[]) =>
      render(
        <PanelSection data-tour="destinations" heading="Destinations" summary={names} fold={{ open: false, onToggle: () => {} }}>
          <input aria-label="Search" />
        </PanelSection>,
      )
    const widths = (whole: number, room: number) => {
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(whole)
      // `clientWidth` is Element's own, where `offsetWidth` is HTMLElement's.
      vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(room)
    }

    it('reads None yet while nothing is added', () => {
      shut([])
      expect(screen.getByRole('button', { name: 'Destinations None yet' })).toBeTruthy()
    })

    it('joins the names with commas while they fit', () => {
      widths(200, 240)
      shut(['The Bulger List', 'Area 1', 'Mount Baker'])
      expect(screen.getByRole('button', { name: 'Destinations The Bulger List, Area 1, Mount Baker' })).toBeTruthy()
    })

    it('says the first name and how many more once they do not', () => {
      widths(300, 240)
      shut(['The Bulger List', 'Area 1', 'Mount Baker'])
      const head = screen.getByRole('button', { name: 'Destinations The Bulger List and 2 more' })
      // The first name may be cut; the count is kept whole beside it.
      const first = screen.getByText('The Bulger List', { selector: 'span:not([aria-hidden])' })
      expect(first.className).toBe(CARD_SECTION.first)
      expect(first.nextElementSibling?.className).toBe(CARD_SECTION.more)
      expect(head.contains(first)).toBe(true)
    })

    it('keeps one name whole however long, cut by its row', () => {
      widths(300, 240)
      shut(['A list with a very long name indeed'])
      expect(screen.getByRole('button', { name: 'Destinations A list with a very long name indeed' })).toBeTruthy()
    })
  })

  // The Metrics section's (i) (record 0366): beside the heading's word, and
  // in a desk's card a button of its own over the heading's, since a button
  // cannot hold another.
  describe('an aside', () => {
    const aside = (onPress: () => void) => <button onClick={onPress}>About</button>

    it('stands beside the heading where there is no fold', () => {
      render(
        <PanelSection data-tour="metrics" heading="Metrics" summary="" aside={aside(() => {})}>
          <input aria-label="Rows" />
        </PanelSection>,
      )
      const heading = screen.getByRole('heading', { name: 'Metrics' })
      expect(heading.nextElementSibling?.textContent).toBe('About')
    })

    it('is pressed without folding the section in a desk card', async () => {
      const onToggle = vi.fn()
      const onPress = vi.fn()
      const { user } = render(
        <PanelSection data-tour="metrics" heading="Metrics" summary="AQI" fold={{ open: false, onToggle }} aside={aside(onPress)}>
          <input aria-label="Rows" />
        </PanelSection>,
      )
      const head = screen.getByRole('button', { name: 'Metrics AQI' })
      const about = screen.getByRole('button', { name: 'About' })
      expect(head.contains(about)).toBe(false)
      expect(head.querySelector(`.${CARD_SECTION.asideRoom.split(' ')[0]}`)).toBeTruthy()
      await user.click(about)
      expect(onPress).toHaveBeenCalledOnce()
      expect(onToggle).not.toHaveBeenCalled()
      await user.click(head)
      expect(onToggle).toHaveBeenCalledOnce()
    })
  })
})
