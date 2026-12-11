import { type RefObject, useId } from 'react'
import Menu from './Menu'
import { IconClose, IconMessageMark } from './icons'
import { ICON_DISMISS, MESSAGE_LIST, MESSAGE_MARK } from '../styles'
import type { PopoverBox } from '../utils/listbox'
import { type FooterMessage, GROUP_HEADING, type MessageGroup, blockerOf, messageGroups } from '../utils/notices'

/** The sheet's heading on a phone, and the list's name to a screen reader (the maintainer, 2026-10-21). */
export const MESSAGES_HEADING = 'Messages'

/**
 * One message: its kind's mark, its words, and its × unless it is a blocker,
 * which stands until the reader supplies what it asks (record 0208). A change
 * is drawn in its short words under its heading (`label`); the live region
 * beside the button reads the whole sentence. Which dismissal the × triggers
 * is `utils/notices.ts`'s.
 */
function MessageRow({ message, sheet, onDismiss }: { message: FooterMessage; sheet: boolean; onDismiss: () => void }) {
  return (
    <div className={sheet ? MESSAGE_LIST.row.sheet : MESSAGE_LIST.row.card}>
      <IconMessageMark kind={message.severity} className={`${MESSAGE_MARK.row} ${MESSAGE_MARK[message.severity]}`} />
      <span className={MESSAGE_LIST.words}>{message.label ?? message.text}</span>
      {blockerOf(message.key) === null && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss notice" className={`${ICON_DISMISS.button} ${MESSAGE_LIST.dismiss}`}>
          <IconClose size={ICON_DISMISS.glyph} />
        </button>
      )}
    </div>
  )
}

/**
 * One group under its heading, the Layers menu's (record 0249): the heading
 * names the group for a screen reader, and a hairline parts its rows.
 */
function MessageGroupRows({
  group,
  messages,
  sheet,
  onDismiss,
}: {
  group: MessageGroup
  messages: readonly FooterMessage[]
  sheet: boolean
  onDismiss: (key: string) => void
}) {
  const headingId = useId()
  return (
    <div role="group" aria-labelledby={headingId} className={sheet ? MESSAGE_LIST.group.sheet : MESSAGE_LIST.group.card}>
      <div id={headingId} className={sheet ? MESSAGE_LIST.heading.sheet : MESSAGE_LIST.heading.card}>
        {GROUP_HEADING[group]}
      </div>
      <div className={MESSAGE_LIST.rows}>
        {messages.map((m) => (
          <MessageRow key={m.key} message={m} sheet={sheet} onDismiss={() => onDismiss(m.key)} />
        ))}
      </div>
    </div>
  )
}

interface Props {
  /** Every message current, in order, which the list stands in its groups. */
  messages: readonly FooterMessage[]
  onDismiss: (key: string) => void
  /** A desk: the card `usePopover` placed under the Analyze button's count, and its exit. */
  card?: { box: PopoverBox; popoverRef: RefObject<HTMLDivElement | null>; closing: boolean }
  /** A phone: a bottom sheet headed Messages, closed by the sheet's own ways out. */
  sheet?: { onClose: () => void }
  /**
   * The tutorial's Messages card holds the list open and frames it (#786): a
   * phone's sheet then leaves the keyboard to the tour's card, as the Layers
   * sheet does for its card.
   */
  held?: boolean
}

// The tour anchor the list stands under: the list at a desk, and on a phone
// the sheet as well, which the tour finds first and frames whole.
const MESSAGES_LIST_ANCHOR = 'messages-list'

// A sheet places itself, so `Menu` reads no ref for it.
const NO_REF: RefObject<HTMLDivElement | null> = { current: null }

/**
 * The list every message is in, which the Analyze button's count opens
 * (record 0377): the messages in four groups, what stops a run, what did not
 * load, what changed since the last analysis and notes, each under the soft
 * heading the Layers menu sets over its groups, each message on a ruled row
 * with its kind's mark. On the one menu (`Menu.tsx`): a card under the count
 * at a desk, 340px wide with a long sentence wrapping inside it, and a bottom
 * sheet headed Messages on a phone.
 */
export default function MessageList({ messages, onDismiss, card, sheet, held = false }: Props) {
  return (
    <Menu
      box={card?.box ?? null}
      popoverRef={card?.popoverRef ?? NO_REF}
      closing={card?.closing ?? false}
      sheet={
        sheet
          ? { heading: MESSAGES_HEADING, onClose: sheet.onClose, tourAnchor: held ? MESSAGES_LIST_ANCHOR : undefined }
          : undefined
      }
    >
      {/* The tutorial's Messages card frames the list with the count. */}
      <div
        role="group"
        aria-label={MESSAGES_HEADING}
        className={sheet ? MESSAGE_LIST.sheet : MESSAGE_LIST.card}
        data-tour="messages-list"
      >
        {messageGroups(messages).map((g) => (
          <MessageGroupRows
            key={g.group}
            group={g.group}
            messages={g.messages}
            sheet={sheet !== undefined}
            onDismiss={onDismiss}
          />
        ))}
      </div>
    </Menu>
  )
}
