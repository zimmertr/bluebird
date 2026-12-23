import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import PopupCard from './PopupCard'
import { render } from '../testSupport/render'
import { CARD_SECTION, ICON_FRAMED, POPUP_CARD } from '../styles'

// The one shell of a popup with a heading (record 0485): its name on a head
// band with a framed x, then what it holds.
describe('PopupCard', () => {
  it('heads a popup with its name and a x that closes it, over its body', () => {
    const onClose = vi.fn()
    const { container } = render(
      <PopupCard title="Bluebird score" onClose={onClose} bodyClassName="rule" bodyAttrs={{ 'data-card-sections': '' }}>
        <p>The rule</p>
      </PopupCard>,
    )
    const card = container.firstElementChild!
    expect(card.className).toBe(POPUP_CARD.card)
    const [head, body] = [...card.children]
    expect(head.className.trim()).toBe(POPUP_CARD.head)
    expect(head.textContent).toBe('Bluebird score')
    expect(body.className).toBe(`${POPUP_CARD.body} rule`)
    expect(body.hasAttribute('data-card-sections')).toBe(true)
    expect(body.textContent).toBe('The rule')
    const close = screen.getByRole('button', { name: 'Close' })
    expect(close.className).toBe(ICON_FRAMED.button)
    fireEvent.click(close)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("says a warning's level after its name, behind its mark and the amber edge", () => {
    const { container } = render(
      <PopupCard title="Avalanche danger" value="Considerable" lead={<i data-mark="" />} warned onClose={() => {}}>
        <p>Zone</p>
      </PopupCard>,
    )
    const head = container.firstElementChild!.firstElementChild!
    expect(head.className).toContain(CARD_SECTION.warned)
    expect(head.firstElementChild!.hasAttribute('data-mark')).toBe(true)
    expect(head.querySelector('p')!.textContent).toBe('Avalanche danger: Considerable')
  })
})
