import type { RefObject } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import MessageList, { MESSAGES_HEADING } from './MessageList'
import { render } from '../testSupport/render'
import { ICON_DISMISS, MENU, MESSAGE_LIST, MESSAGE_MARK } from '../styles'
import type { PopoverBox } from '../utils/listbox'
import type { FooterMessage } from '../utils/notices'

// The one list every message is in (record 0377): four groups under the
// Layers menu's headings on the one menu, a card at a desk and a sheet
// headed Messages on a phone, each message a mark, its words and its × unless
// it is a blocker, and nothing announced from here.

const MESSAGES: FooterMessage[] = [
  { key: 'window:aqi-horizon', text: 'A note.', severity: 'info' },
  { key: 'cue:model-changed', text: 'A new forecast model requires a new analysis.', label: 'Forecast model', severity: 'pending' },
  { key: 'error:boom', text: 'Run failed.', severity: 'error' },
  { key: 'blocker:dates', text: 'Select at least one date to analyze.', severity: 'error' },
  { key: 'aqi:partial', text: 'Air quality data is missing for some destinations.', severity: 'warn' },
]

// Where `usePopover` would put the card; the list draws the same wherever.
const BOX: PopoverBox = {
  align: { left: 20 },
  width: null,
  minWidth: 120,
  maxWidth: 400,
  maxHeight: 300,
  placement: 'below',
  offset: { top: 100 },
}
const NO_REF: RefObject<HTMLDivElement | null> = { current: null }
const CARD = { box: BOX, popoverRef: NO_REF, closing: false }

const list = () => screen.getByRole('group', { name: MESSAGES_HEADING })
const groups = () => within(list()).getAllByRole('group')

describe('MessageList', () => {
  it('stands the messages in four groups under their headings, in order inside each', () => {
    render(<MessageList messages={MESSAGES} onDismiss={() => {}} card={CARD} />)
    expect(groups().map((g) => g.getAttribute('aria-labelledby') && document.getElementById(g.getAttribute('aria-labelledby')!)!.textContent)).toEqual([
      'Before you analyze',
      'Did not load',
      'Changed since the last analysis',
      'Notes',
    ])
    expect(within(groups()[3]).getByText('Air quality data is missing for some destinations.')).toBeTruthy()
    const notes = groups()[3].lastElementChild!
    expect(notes.className).toBe(MESSAGE_LIST.rows)
    expect([...notes.children].map((r) => r.textContent)).toEqual([
      'A note.',
      'Air quality data is missing for some destinations.',
    ])
  })

  // A change is drawn in its short words under its heading; the live region
  // in the split reads the whole sentence.
  it('draws a change in its short words', () => {
    render(<MessageList messages={MESSAGES} onDismiss={() => {}} card={CARD} />)
    const changes = within(list()).getByRole('group', { name: 'Changed since the last analysis' })
    expect(changes.textContent).toContain('Forecast model')
    expect(changes.textContent).not.toContain('requires a new analysis')
  })

  // A kind is told by its mark, shape and ink, and the words stay in the
  // ordinary ink.
  it("marks every row with its kind and sets the words in the row's own type", () => {
    render(<MessageList messages={MESSAGES} onDismiss={() => {}} card={CARD} />)
    const row = within(list()).getByText('Run failed.').parentElement!
    expect(row.className).toBe(MESSAGE_LIST.row.card)
    expect(row.firstElementChild!.getAttribute('class')).toContain(`${MESSAGE_MARK.row} ${MESSAGE_MARK.error}`)
    expect(within(list()).getByText('Run failed.').className).toBe(MESSAGE_LIST.words)
    const change = within(list()).getByText('Forecast model').parentElement!
    expect(change.firstElementChild!.getAttribute('class')).toContain(MESSAGE_MARK.pending)
  })

  it('gives every message but a blocker a dismiss, keyed on the message', () => {
    const onDismiss = vi.fn()
    render(<MessageList messages={MESSAGES} onDismiss={onDismiss} card={CARD} />)
    const [block, fail, change, notes] = groups()
    fireEvent.click(within(fail).getByRole('button', { name: 'Dismiss notice' }))
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith('error:boom')
    expect(within(block).queryByRole('button')).toBeNull()
    expect(within(change).getAllByRole('button', { name: 'Dismiss notice' })).toHaveLength(1)
    expect(within(notes).getAllByRole('button', { name: 'Dismiss notice' })).toHaveLength(2)
    expect(within(notes).getAllByRole('button')[0].className).toBe(`${ICON_DISMISS.button} ${MESSAGE_LIST.dismiss}`)
  })

  // At a desk the list is the one menu's card, portalled out of the tree.
  it('stands on the menu card at a desk, named Messages, announcing nothing', () => {
    const { container } = render(<MessageList messages={MESSAGES} onDismiss={() => {}} card={CARD} />)
    const card = list().closest<HTMLElement>('[style]')!
    expect(card.className).toBe(MENU.card)
    expect(container.contains(card)).toBe(false)
    expect(list().className).toBe(MESSAGE_LIST.card)
    expect(groups()[0].className).toBe(MESSAGE_LIST.group.card)
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  // On a phone it is a bottom sheet headed Messages, closed by Done.
  it('is a sheet headed Messages on a phone, closed by Done', () => {
    const onClose = vi.fn()
    render(<MessageList messages={MESSAGES} onDismiss={() => {}} sheet={{ onClose }} />)
    const sheet = screen.getByRole('dialog', { name: MESSAGES_HEADING })
    expect(sheet.contains(list())).toBe(true)
    expect(list().className).toBe(MESSAGE_LIST.sheet)
    expect(groups()).toHaveLength(4)
    expect(within(list()).getByText('Run failed.').parentElement!.className).toBe(MESSAGE_LIST.row.sheet)
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
