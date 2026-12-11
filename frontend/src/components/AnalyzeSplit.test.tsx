import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import AnalyzeSplit, { MessageRegion, messagesLabel } from './AnalyzeSplit'
import { panelMessages } from '../testSupport/fixtures'
import { placeAt, render } from '../testSupport/render'
import { ANALYZE_SPLIT, BLOCKED, DISABLED, MESSAGE_MARK, SR_ONLY } from '../styles'
import type { FooterMessage } from '../utils/notices'

// Analyze and its messages as one split control (record 0377): the run half,
// the count half with the worst message's mark, the one live region, and the
// list the count opens, a card at a desk and a sheet on a phone. Which
// messages exist is `usePanelMessages`'s suite; this one is where they land
// and how the list opens.

type Props = ComponentProps<typeof AnalyzeSplit>

function props(over: Partial<Props> = {}): Props {
  return {
    size: 'chip',
    analyzeEnabled: true,
    word: 'Analyze',
    onAnalyze: () => {},
    messages: panelMessages(),
    ...over,
  }
}

const MESSAGES: FooterMessage[] = [
  { key: 'blocker:types', text: 'Pick a type.', severity: 'error' },
  { key: 'cue:model-changed', text: 'A new forecast model requires a new analysis.', label: 'Forecast model', severity: 'pending' },
  { key: 'error:boom', text: 'Run failed.', severity: 'error' },
  { key: 'window:aqi-horizon', text: 'A note.', severity: 'info' },
]

const run = () => screen.getByRole('button', { name: /^(Analyze|Analyzing…|Try again)$/ }) as HTMLButtonElement
const count = () => screen.getByRole('button', { name: /^\d+ messages?$/ })
const list = () => screen.getByRole('group', { name: 'Messages' })

afterEach(() => vi.restoreAllMocks())

describe('AnalyzeSplit', () => {
  it('analyzes on a press while enabled', async () => {
    const onAnalyze = vi.fn()
    const { user } = render(<AnalyzeSplit {...props({ onAnalyze })} />)
    await user.click(run())
    expect(onAnalyze).toHaveBeenCalledOnce()
  })

  it('wears the chip at a desk and the floating button on a phone', () => {
    const { rerender } = render(<AnalyzeSplit {...props()} />)
    expect(run().parentElement!.className).toBe(ANALYZE_SPLIT.chip)
    expect(run().className).toBe(`${ANALYZE_SPLIT.runChip} ${DISABLED} ${BLOCKED}`)
    rerender(<AnalyzeSplit {...props({ size: 'fab' })} />)
    expect(run().parentElement!.className).toBe(ANALYZE_SPLIT.fab)
    expect(run().className).toBe(`${ANALYZE_SPLIT.runFab} ${DISABLED} ${BLOCKED}`)
    // The tour's Analyze step lights the run half at either width (#536).
    expect(run().dataset.tour).toBe('analyze')
  })

  it('disables the run half while busy, and reads the word it is handed', () => {
    const { rerender } = render(<AnalyzeSplit {...props({ analyzeEnabled: false, word: 'Analyzing…' })} />)
    expect(run().disabled).toBe(true)
    expect(run().getAttribute('aria-disabled')).toBeNull()
    // After a failed run the one button is the retry (#736): same button,
    // same command, a different word.
    const onAnalyze = vi.fn()
    rerender(<AnalyzeSplit {...props({ word: 'Try again', onAnalyze })} />)
    fireEvent.click(run())
    expect(onAnalyze).toHaveBeenCalledOnce()
  })

  // The width is the widest word's whichever is showing: every word stands
  // in one cell, the others invisible and out of the name.
  it('reserves the width of every word, and names itself by the one it shows', () => {
    const { rerender } = render(<AnalyzeSplit {...props()} />)
    const cell = () => run().firstElementChild as HTMLElement
    const words = () => [...cell().children] as HTMLElement[]
    expect(cell().className).toBe(ANALYZE_SPLIT.words)
    expect(words().map((w) => w.textContent)).toEqual(['Analyze', 'Analyzing…', 'Try again'])
    for (const hidden of words().slice(1)) {
      expect(hidden.className).toBe(ANALYZE_SPLIT.wordHidden)
      expect(hidden.getAttribute('aria-hidden')).toBe('true')
    }
    rerender(<AnalyzeSplit {...props({ word: 'Try again' })} />)
    expect(words().map((w) => w.textContent)).toEqual(['Try again', 'Analyze', 'Analyzing…'])
  })

  it('draws no count half and opens no list with nothing to say', () => {
    render(<AnalyzeSplit {...props()} />)
    expect(screen.queryByRole('button', { name: /messages?$/ })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Messages' })).toBeNull()
  })

  it("counts the messages beside Analyze with the worst one's mark, and opens the list from the count", async () => {
    const { user } = render(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES }) })} />)
    expect(count().textContent).toBe('4')
    expect(count().getAttribute('aria-label')).toBe('4 messages')
    expect(count().className).toBe(ANALYZE_SPLIT.countChip)
    expect(count().firstElementChild!.className).toBe(`${MESSAGE_MARK.count} ${MESSAGE_MARK.error}`)
    // Inside the one outline, after the rule.
    expect(count().parentElement).toBe(run().parentElement)
    expect(count().previousElementSibling!.className).toBe(ANALYZE_SPLIT.rule.rest)
    expect(screen.queryByRole('group', { name: 'Messages' })).toBeNull()
    await user.click(count())
    expect(count().getAttribute('aria-expanded')).toBe('true')
    // The rule goes unseen while the count is lit and keeps its place.
    expect(count().previousElementSibling!.className).toBe(ANALYZE_SPLIT.rule.lit)
    // A desk's count ends in the trigger's chevron, up while the list is out.
    expect(count().querySelector('svg:last-child')).not.toBeNull()
    expect(list()).toBeTruthy()
    await user.click(count())
    expect(screen.queryByRole('group', { name: 'Messages' })).toBeNull()
  })

  // The count's mark is the worst kind current: a change alone wears the
  // pending dot, which a note does not outrank.
  it('marks the count with the worst kind current', () => {
    const changeAndNote = MESSAGES.slice(1, 2).concat(MESSAGES[3])
    render(<AnalyzeSplit {...props({ messages: panelMessages({ messages: changeAndNote }) })} />)
    expect(count().firstElementChild!.className).toBe(`${MESSAGE_MARK.count} ${MESSAGE_MARK.pending}`)
  })

  // #834: a message arriving moves the mark once. The two spellings take
  // turns, because a new animation name is what plays it again on the same
  // element, and the element (and a keyboard on it) stays.
  it('moves the mark once per arrival, alternating the two spellings on one element', () => {
    const one = panelMessages({ messages: MESSAGES.slice(3) })
    const { rerender } = render(<AnalyzeSplit {...props({ messages: one })} />)
    const mark = count().firstElementChild!
    expect(mark.className).toBe(`${MESSAGE_MARK.count} ${MESSAGE_MARK.info}`)
    rerender(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES.slice(2), arrivalSeq: 1 }) })} />)
    expect(count().firstElementChild).toBe(mark)
    expect(mark.className).toBe(`${MESSAGE_MARK.count} ${MESSAGE_MARK.error} ${MESSAGE_MARK.arrivalOdd}`)
    rerender(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES, arrivalSeq: 2 }) })} />)
    expect(mark.className).toBe(`${MESSAGE_MARK.count} ${MESSAGE_MARK.error} ${MESSAGE_MARK.arrivalEven}`)
  })

  // A blocker greys the run half and leaves it live (the maintainer,
  // 2026-10-21): a press on it opens the list, and runs nothing.
  it('opens the list from a press on the greyed run half while a blocker holds it', async () => {
    const onAnalyze = vi.fn()
    const blocked = panelMessages({ messages: [MESSAGES[0]], analyzeEnabled: false, blocked: true })
    const { user } = render(<AnalyzeSplit {...props({ onAnalyze, analyzeEnabled: false, messages: blocked })} />)
    expect(run().disabled).toBe(false)
    expect(run().getAttribute('aria-disabled')).toBe('true')
    await user.click(run())
    expect(onAnalyze).not.toHaveBeenCalled()
    expect(within(list()).getByText('Pick a type.')).toBeTruthy()
    await user.click(run())
    expect(screen.queryByRole('group', { name: 'Messages' })).toBeNull()
  })

  it('hands a dismissal up by its key', async () => {
    const dismiss = vi.fn()
    const { user } = render(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES, dismiss }) })} />)
    await user.click(count())
    const failed = within(list()).getByRole('group', { name: 'Did not load' })
    await user.click(within(failed).getByRole('button', { name: 'Dismiss notice' }))
    expect(dismiss).toHaveBeenCalledExactlyOnceWith('error:boom')
  })

  // The list goes with the last message, since there is nothing left to list.
  it('closes the list when the last message goes', async () => {
    const { user, rerender } = render(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES }) })} />)
    await user.click(count())
    expect(list()).toBeTruthy()
    rerender(<AnalyzeSplit {...props()} />)
    expect(screen.queryByRole('group', { name: 'Messages' })).toBeNull()
    expect(screen.queryByRole('button', { name: /messages?$/ })).toBeNull()
  })

  // The tutorial's Messages card holds the list open over its demonstration
  // (#786), under the anchor the card frames, and lets it go when it moves on.
  it('holds the list open for the tutorial, and lets it go with the card', () => {
    const { rerender } = render(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES, held: true }) })} />)
    expect(list().getAttribute('data-tour')).toBe('messages-list')
    expect(count().getAttribute('aria-expanded')).toBe('true')
    expect(count().dataset.tour).toBe('messages')
    rerender(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES }) })} />)
    expect(screen.queryByRole('group', { name: 'Messages' })).toBeNull()
  })

  // A box that arrives already holding its text is not announced by most
  // screen readers, so the region is there before anything is said (#576),
  // and holds every message, in its whole sentence, whether or not the list
  // is open.
  it('keeps one live region mounted in the split, holding every message in full', () => {
    const { rerender } = render(<AnalyzeSplit {...props()} />)
    const region = screen.getByRole('status')
    expect(region.textContent).toBe('')
    expect(region.parentElement).toBe(run().parentElement)
    rerender(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES }) })} />)
    expect(screen.getByRole('status')).toBe(region)
    expect(region.textContent).toContain('A new forecast model requires a new analysis.')
    expect(screen.getAllByRole('status')).toHaveLength(1)
  })

  // Analyze turns disabled under the keyboard that pressed it; once the run
  // is over and whatever held the focus meanwhile is gone, the focus comes
  // back to it rather than to the body (#576).
  it('takes the keyboard back when a run ends and the focus has nowhere else', async () => {
    const { user, rerender } = render(
      <>
        <AnalyzeSplit {...props()} />
        <button>Cancel</button>
      </>,
    )
    await user.click(run())
    rerender(
      <>
        <AnalyzeSplit {...props({ analyzeEnabled: false, word: 'Analyzing…' })} />
        <button>Cancel</button>
      </>,
    )
    screen.getByRole('button', { name: 'Cancel' }).focus()
    rerender(<AnalyzeSplit {...props()} />)
    expect(document.activeElement).toBe(run())
  })

  // #803: a failure shown only as a count reads as no failure at all, so a
  // run that fails opens the list itself.
  it('opens the list when a run fails, and closes it as a press would', async () => {
    const failed = panelMessages({ messages: MESSAGES, failureSeq: 1 })
    const { rerender, user } = render(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES }) })} />)
    expect(screen.queryByRole('group', { name: 'Messages' })).toBeNull()
    rerender(<AnalyzeSplit {...props({ messages: failed })} />)
    expect(list()).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('group', { name: 'Messages' })).toBeNull()
    rerender(<AnalyzeSplit {...props({ messages: { ...failed } })} />)
    expect(screen.queryByRole('group', { name: 'Messages' })).toBeNull()
    rerender(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES, failureSeq: 2 }) })} />)
    expect(list()).toBeTruthy()
  })

  // #834: a check or the basemap failing opens a desk's list too, and leaves
  // the keyboard where it was, since the line can land while the reader types
  // in a field. A failed run over the open list takes the keyboard in.
  it('opens the list for a check or basemap failure without taking the keyboard', () => {
    const field = document.createElement('input')
    document.body.append(field)
    field.focus()
    const { rerender } = render(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES }) })} />)
    rerender(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES, openingSeq: 1 }) })} />)
    expect(list()).toBeTruthy()
    expect(document.activeElement).toBe(field)
    rerender(<AnalyzeSplit {...props({ messages: panelMessages({ messages: MESSAGES, openingSeq: 1, failureSeq: 1 }) })} />)
    expect(list().contains(document.activeElement)).toBe(true)
    field.remove()
  })

  // A desk's card stands under the split from its left edge, as the Layers
  // card stands under its chip, and a long line wraps inside it.
  it("stands a desk's list under the split's left edge, a long line wrapping", async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => 120)
    const long: FooterMessage = {
      key: 'blocker:over-cap',
      text: 'This search covers 2,613 destinations. The analysis limit is 1,500 destinations.',
      severity: 'error',
    }
    const { user } = render(<AnalyzeSplit {...props({ messages: panelMessages({ messages: [long] }) })} />)
    placeAt(run().parentElement!, { left: 210, top: 56, width: 132, height: 32 })
    await user.click(count())
    const card = list().closest<HTMLElement>('[style]')!
    expect(card.style.left).toBe('210px')
    let el: HTMLElement | null = within(list()).getByText(long.text)
    while (el && el !== card) {
      expect(el.className).not.toMatch(/whitespace-nowrap/)
      el = el.parentElement
    }
  })

  // A phone's count opens the messages as a sheet headed Messages, and
  // carries no chevron, its sheet rising from below.
  it("opens a phone's messages as a sheet headed Messages", () => {
    render(<AnalyzeSplit {...props({ size: 'fab', messages: panelMessages({ messages: MESSAGES }) })} />)
    expect(count().className).toBe(ANALYZE_SPLIT.countFab)
    expect(count().querySelectorAll('svg')).toHaveLength(1)
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(count())
    const sheet = screen.getByRole('dialog', { name: 'Messages' })
    expect(within(sheet).getByText('Forecast model')).toBeTruthy()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  // #834: on a phone a check or the basemap failing opens the sheet, which
  // takes the keyboard, being modal (the maintainer, 2026-10-30).
  it("opens a phone's sheet for a check or basemap failure, keyboard and all", () => {
    const { rerender } = render(<AnalyzeSplit {...props({ size: 'fab', messages: panelMessages({ messages: MESSAGES }) })} />)
    rerender(<AnalyzeSplit {...props({ size: 'fab', messages: panelMessages({ messages: MESSAGES, openingSeq: 1 }) })} />)
    const sheet = screen.getByRole('dialog', { name: 'Messages' })
    expect(sheet.contains(document.activeElement)).toBe(true)
  })

  // The tutorial's Messages card frames a phone's sheet whole.
  it("holds a phone's sheet open for the tutorial under the anchor its card frames", () => {
    render(<AnalyzeSplit {...props({ size: 'fab', messages: panelMessages({ messages: MESSAGES, held: true }) })} />)
    const sheet = screen.getByRole('dialog', { name: 'Messages' })
    expect(sheet.closest('[data-tour="messages-list"]')).not.toBeNull()
  })

  it('names one message in the singular and the rest in the plural', () => {
    expect(messagesLabel(1)).toBe('1 message')
    expect(messagesLabel(2)).toBe('2 messages')
  })
})

describe('MessageRegion', () => {
  // A region that arrives already holding its text is not announced, so it
  // is mounted empty and the same element holds every message after (#576).
  it('is one live region, out of sight, holding every message in order', () => {
    const { rerender } = render(<MessageRegion messages={[]} />)
    const region = screen.getByRole('status')
    expect(region.className).toBe(SR_ONLY)
    expect(region.textContent).toBe('')
    rerender(<MessageRegion messages={MESSAGES} />)
    expect(screen.getByRole('status')).toBe(region)
    expect([...region.children].map((p) => p.textContent)).toEqual([
      'Pick a type.',
      'A new forecast model requires a new analysis.',
      'Run failed.',
      'A note.',
    ])
  })
})
