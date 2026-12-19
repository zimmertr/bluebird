import { createElement } from 'react'
import { vi } from 'vitest'
import MapCard, { type MapCardHandlers } from '../components/MapCard'
import { CARD_ACTION_ATTR, type CardModel } from '../utils/destinationCard'
import { CARD_FOLD_ATTR, CARD_RESIZE_ATTR, POPUP_BODY_ATTR } from '../utils/popup/popupChrome'
import { render } from './render'
import { cardText, shownText } from './shownText'

// MapLibre's Popup for a component test: the two elements the library builds,
// on the page, holding the element the app hands it, so React draws a card
// into it and a test presses, focuses and scrolls the card itself. It records
// what the map's modules ask of a popup and fires `close` when removed, as
// MapLibre's does. A test takes it with
//
//   vi.mock('maplibre-gl', async () => ({ Popup: (await import('../testSupport/domPopup')).DomPopup }))
//
// and reads the popups it made from `popups`, which `clearPopups` empties
// between tests.

/** Every popup made since the last `clearPopups`, in order, closed ones too. */
export const popups: DomPopup[] = []

/**
 * How big a card stands, which jsdom, laying nothing out, cannot say: 280 by
 * 200 with a body of 150, whatever it holds, unless a test says otherwise.
 */
export const look: {
  width: (popup: HTMLElement) => number
  height: (popup: HTMLElement) => number
  body: (body: HTMLElement) => number
} = { width: () => 280, height: () => 200, body: () => 150 }
const DEFAULT_LOOK = { ...look }

export function clearPopups(): void {
  for (const popup of popups) popup.element.remove()
  popups.length = 0
  Object.assign(look, DEFAULT_LOOK)
}

const measured = (side: 'width' | 'height') =>
  function (this: HTMLElement): number {
    if (this.classList.contains('maplibregl-popup')) return look[side](this)
    // The library's box fills the popup's width.
    const popup = side === 'width' && this.classList.contains('maplibregl-popup-content') ? this.parentElement : null
    if (popup) return look.width(popup)
    if (side === 'height' && this.hasAttribute(POPUP_BODY_ATTR)) return look.body(this)
    return 0
  }
Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: measured('width') })
Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: measured('height') })

/**
 * What an element holds, its attributes and its styles in one order. React
 * writes a changed card's after the ones that stayed, so a card drawn twice
 * and one drawn once say the same thing in a different order.
 */
function inOneOrder(el: Element): string {
  const copy = el.cloneNode(true) as Element
  for (const node of copy.querySelectorAll('*')) {
    const attributes = [...node.attributes].map(({ name, value }) => [name, value] as const).sort(([a], [b]) => (a < b ? -1 : 1))
    for (const [name] of attributes) node.removeAttribute(name)
    for (const [name, value] of attributes)
      node.setAttribute(name, name === 'style' ? value.split(';').map((s) => s.trim()).filter(Boolean).sort().join('; ') : value)
  }
  return copy.innerHTML
}

export class DomPopup {
  readonly element = document.createElement('div')
  /** The library's own box, which the app's card is dressed on. */
  readonly content = document.createElement('div')
  at: unknown = undefined
  maxWidth: string | undefined = undefined
  removed = false
  options: Record<string, unknown>
  private closers: (() => void)[] = []

  constructor(options: Record<string, unknown> = {}) {
    this.options = { ...options }
    this.element.className = `maplibregl-popup maplibregl-popup-anchor-${String(options.anchor)}`
    this.content.className = 'maplibregl-popup-content'
    this.element.append(this.content)
    popups.push(this)
  }

  setLngLat(at: unknown) {
    this.at = at
    return this
  }
  getLngLat() {
    return this.at
  }
  setDOMContent(node: Node) {
    this.content.append(node)
    return this
  }
  setMaxWidth(maxWidth: string) {
    this.maxWidth = maxWidth
    return this
  }
  addTo() {
    document.body.append(this.element)
    return this
  }
  getElement() {
    return this.element
  }
  isOpen() {
    return !this.removed
  }
  on(_type: string, fn: () => void) {
    this.closers.push(fn)
    return this
  }
  remove() {
    this.element.remove()
    this.removed = true
    for (const fn of this.closers) fn()
    return this
  }

  /** What React drew, as the page holds it. */
  get html(): string {
    const drawn = this.content.firstElementChild
    return drawn ? inOneOrder(drawn) : ''
  }
  /** What the card reads, folded sections included. */
  get text(): string {
    return cardText(this.content)
  }
  /** The same less what its folds hide. */
  get shown(): string {
    return shownText(this.content)
  }
  /** The card's scrolling body. A card with no section has none. */
  get body(): HTMLElement {
    return this.part(`[${POPUP_BODY_ATTR}]`)
  }
  /** The one button a card carries. */
  get action(): HTMLElement {
    return this.part(`[${CARD_ACTION_ATTR}]`)
  }
  get handle(): HTMLElement {
    return this.part(`[${CARD_RESIZE_ATTR}]`)
  }
  /** One section's chevron, by the key its fold is kept under. */
  fold(key: string): HTMLElement {
    return this.part(`[${CARD_FOLD_ATTR}="${key}"]`)
  }
  private part(selector: string): HTMLElement {
    const found = this.content.querySelector<HTMLElement>(selector)
    if (!found) throw new Error(`The card has no ${selector}`)
    return found
  }
}

/** Presses, moves or lifts a pointer on an element, at a time of the test's choosing. */
export function pointer(
  el: EventTarget,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  { timeStamp, ...init }: PointerEventInit & { timeStamp?: number } = {},
): void {
  const event = new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, ...init })
  if (timeStamp !== undefined) Object.defineProperty(event, 'timeStamp', { value: timeStamp })
  el.dispatchEvent(event)
}

/** Handlers that record what a card asked for, for a test of the card alone. */
export function cardHandlers() {
  return {
    onAction: vi.fn<MapCardHandlers['onAction']>(),
    onFold: vi.fn<MapCardHandlers['onFold']>(),
    onScoreInfo: vi.fn<MapCardHandlers['onScoreInfo']>(),
    onResizeDown: vi.fn<MapCardHandlers['onResizeDown']>(),
    onHeadDown: vi.fn<MapCardHandlers['onHeadDown']>(),
    onEdgeDown: vi.fn<MapCardHandlers['onEdgeDown']>(),
  }
}

/** The page a card saying this draws, to hold a card on the map against. */
export function drawnCard(model: CardModel): string {
  const { container, unmount } = render(createElement(MapCard, { model, handlers: cardHandlers() }))
  const html = inOneOrder(container)
  unmount()
  return html
}
