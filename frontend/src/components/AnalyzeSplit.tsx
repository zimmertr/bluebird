import { useCallback, useEffect, useRef, useState } from 'react'
import { useTakeOrphanedFocus } from '../hooks/useFocusHandoff'
import { useOpenOnFailure } from '../hooks/useOpenOnFailure'
import { usePopover } from '../hooks/usePopover'
import type { PanelMessages } from '../hooks/usePanelMessages'
import { ANALYZE_SPLIT, BLOCKED, DISABLED, MESSAGE_MARK, SR_ONLY } from '../styles'
import { ACTION_WORDS, type ActionWord } from '../utils/analysis/analyzeGate'
import type { FooterMessage } from '../utils/notices'
import { IconChevron, IconMessageMark } from './icons'
import MessageList from './MessageList'

/** The count half's accessible name: the count and the word, since the digit alone names nothing. */
export function messagesLabel(count: number): string {
  return `${count} message${count === 1 ? '' : 's'}`
}

/**
 * The one live region, mounted for good inside the split and holding every
 * message current, out of sight: a box that arrives already holding its text
 * is not announced by most screen readers (#576), and the list is mounted
 * only while it is open. So a screen reader hears each message as it arrives,
 * in its whole sentence, whether or not the list is up. One region on the
 * page, in the one Analyze of the width; the linter's `style-live-region`
 * check holds it to this file.
 */
export function MessageRegion({ messages }: { messages: readonly FooterMessage[] }) {
  return (
    <div role="status" className={SR_ONLY}>
      {messages.map((m) => (
        <p key={m.key}>{m.text}</p>
      ))}
    </div>
  )
}

// The list shut, open from a press or a failed run, or open from a check or
// the basemap failing with the keyboard left where it was (#834).
type ListState = boolean | 'quiet'

interface Props {
  /** A desk's chip at the end of the map's chip row, or a phone's floating button at the bottom right. */
  size: 'chip' | 'fab'
  /** The panel's Analyze gate (`analyzeGateFor`). */
  analyzeEnabled: boolean
  /**
   * What the run half reads (#736, `actionWord`): `Analyze`, `Analyzing…`
   * while a run is up, or `Try again` while the last run's failure stands
   * and the panel still describes the request that failed.
   */
  word: ActionWord
  /** The panel's Analyze command itself, never a second path to it. */
  onAnalyze: () => void
  /** Every message the panel has to say, with its count, its worst kind and its dismissals (`usePanelMessages`). */
  messages: PanelMessages
}

/**
 * Analyze and its messages as one split control (PR 1048, record 0377), the
 * one Analyze at either width: the last member of the map's chip row at a
 * desk, and a phone's floating button at the bottom right (record 0135).
 *
 * The run half runs the panel's command. While a blocker greys it, it stays
 * live (`aria-disabled`, `BLOCKED`) and a press on it opens the list instead,
 * which says why (the maintainer, 2026-10-21). The count half stands while
 * there is a message: the worst one's mark and the count, which opens the
 * list, a card under the split at a desk and the Messages sheet on a phone.
 *
 * The list goes with its last message. The tutorial's Messages card holds it
 * open (`messages.held`). A run that fails opens it (#803), and so does a
 * check or the basemap failing (#834): at a desk that one leaves the keyboard
 * where it is, because it lands while the reader may be typing; a phone's
 * sheet takes the keyboard as it always does, since it is modal.
 */
export default function AnalyzeSplit({ size, analyzeEnabled, word, onAnalyze, messages }: Props) {
  const desk = size === 'chip'
  const { count, worst, blocked, held } = messages

  // A run disables the run half under the keyboard that pressed it, and the
  // overlay's Cancel takes the focus meanwhile; when the run ends the focus
  // comes back here rather than to the body (#576).
  const runRef = useRef<HTMLButtonElement>(null)
  useTakeOrphanedFocus(runRef, analyzeEnabled)

  const [listState, setListState] = useState<ListState>(false)
  const open = listState !== false || held
  const countRef = useRef<HTMLButtonElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  // A desk's card stands 4px under the split from its left edge, as the
  // Layers card stands under its chip. A press on the run half is the
  // split's own (`ownPressRef`), so a blocked Analyze toggles the list
  // without the press-outside rule closing it first.
  const { popoverRef, box, closing } = usePopover({
    open: open && desk,
    onOpenChange: setListState,
    triggerRef: countRef,
    anchorRef: shellRef,
    ownPressRef: runRef,
    takeFocus: listState !== 'quiet',
  })
  useEffect(() => {
    if (count === 0) setListState(false)
  }, [count])
  const openList = useCallback(() => setListState(true), [])
  const openQuietly = useCallback(() => setListState((was) => (was === false ? 'quiet' : was)), [])
  useOpenOnFailure(messages.failureSeq, openList)
  useOpenOnFailure(messages.openingSeq, desk ? openQuietly : openList)
  const toggle = () => setListState((was) => was === false)

  // One spelling of the arrival per count, alternating, so each new count
  // names a new animation and plays it again (`MESSAGE_MARK.arrivalOdd`).
  const arrival =
    messages.arrivalSeq === 0 ? '' : ` ${messages.arrivalSeq % 2 === 1 ? MESSAGE_MARK.arrivalOdd : MESSAGE_MARK.arrivalEven}`

  return (
    <>
      {/* The tutorial's Analyze step (#536), which lights both halves. */}
      <div ref={shellRef} className={desk ? ANALYZE_SPLIT.chip : ANALYZE_SPLIT.fab} data-tour="analyze-split">
        {/* Disabled only while busy: a blocker greys the half and leaves it
            live, so a press on it opens the list that says why. */}
        <button
          ref={runRef}
          type="button"
          onClick={blocked ? toggle : onAnalyze}
          disabled={!analyzeEnabled && !blocked}
          aria-disabled={blocked || undefined}
          className={`${desk ? ANALYZE_SPLIT.runChip : ANALYZE_SPLIT.runFab} ${DISABLED} ${BLOCKED}`}
          // The half that runs, which the browser suite presses.
          data-tour="analyze"
        >
          {/* Every word in one cell, so the half is the widest one's width
              whichever it reads; the others are invisible and unread. */}
          <span className={ANALYZE_SPLIT.words}>
            <span>{word}</span>
            {ACTION_WORDS.filter((w) => w !== word).map((w) => (
              <span key={w} aria-hidden="true" className={ANALYZE_SPLIT.wordHidden}>
                {w}
              </span>
            ))}
          </span>
        </button>
        {count > 0 && worst !== null && (
          <>
            <button
              ref={countRef}
              type="button"
              aria-label={messagesLabel(count)}
              aria-expanded={open}
              onClick={toggle}
              // The tutorial's Messages card, which the tour skips while
              // there is no count to point at.
              data-tour="messages"
              className={desk ? ANALYZE_SPLIT.countChip : ANALYZE_SPLIT.countFab}
            >
              <span className={`${MESSAGE_MARK.count} ${MESSAGE_MARK[worst]}${arrival}`}>
                <IconMessageMark kind={worst} />
              </span>
              {count}
              {desk && <IconChevron up={open} className={ANALYZE_SPLIT.chevron} />}
            </button>
          </>
        )}
        <MessageRegion messages={messages.messages} />
      </div>
      {desk && box && (
        <MessageList messages={messages.messages} onDismiss={messages.dismiss} card={{ box, popoverRef, closing }} held={held} />
      )}
      {!desk && open && (
        <MessageList
          messages={messages.messages}
          onDismiss={messages.dismiss}
          sheet={{ onClose: () => setListState(false) }}
          held={held}
        />
      )}
    </>
  )
}
