import { useRef, useState } from 'react'
import { usePopover } from '../hooks/usePopover'
import { CARD_TEXT, SR_ONLY, SUMMARY } from '../styles'
import { type PickSection, warningWords } from '../utils/results/pickDangers'
import { LayerSection, SectionLines, SectionMark, SectionValue } from './MapCard'
import Menu, { MenuButton } from './Menu'
import PopupCard from './PopupCard'

interface Props {
  /** The destination, which heads the sheet on a phone. */
  name: string
  /** One thing it is warned of (`pickWarnings`). */
  warning: PickSection
  /** Whether it is the only one, and has the room to say how far. */
  alone: boolean
  /** A phone, whose menus are sheets (record 0136). */
  sheet: boolean
  /** Lab (#1155): the label's words, where the table says them its own way. */
  words?: ReturnType<typeof warningWords>
}

/** It stands open and cannot fold. */
const OPEN = { open: true, frame: {} } as const

/**
 * One of a destination's warnings in the Summary (#956): a label under its
 * name, which opens the warning as its marker's card says it, in the popup
 * shell at a desk, headed by the warning with a × (record 0485), and as a
 * section of a phone's sheet, which the destination heads. Each
 * has its own, in the fewest words, so several fit on one line and none is
 * left to a count (the maintainer, 2026-12-18: "display everything at once
 * and not have the information be lossy").
 */
export default function PickWarning({ name, warning, alone, sheet, words }: Props) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  // Closed to the hook on a phone, whose sheet places and dismisses itself.
  const { popoverRef, box, closing } = usePopover({ open: open && !sheet, onOpenChange: setOpen, triggerRef })
  const { word, detail, unseen } = words ?? warningWords(warning, alone)
  return (
    <>
      <MenuButton
        ref={triggerRef}
        shape="warning"
        chevron={false}
        open={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      >
        <SectionMark section={warning} />
        {/* The spaces are the button's name's: a flex row draws none, and
            without them a screen reader runs the parts together. */}
        <span className={CARD_TEXT.bold}>{word}</span>
        {detail !== null && <> <span>{detail}</span></>}
        {unseen !== null && <> <span className={SR_ONLY}>{unseen}</span></>}
      </MenuButton>
      {(box || (sheet && open)) && (
        <Menu
          box={box}
          popoverRef={popoverRef}
          closing={closing}
          sheet={sheet ? { heading: name, onClose: () => setOpen(false) } : undefined}
        >
          {sheet ? (
            <div data-card-sections="" className={`${CARD_TEXT.card} ${CARD_TEXT.body} ${SUMMARY.warningsSheet}`}>
              <LayerSection section={warning} shared={OPEN} foldKey={warning.kind} />
            </div>
          ) : (
            <PopupCard
              name={warning.layer}
              value={<SectionValue section={warning} />}
              lead={<SectionMark section={warning} />}
              warned
              onClose={() => {
                setOpen(false)
                triggerRef.current?.focus()
              }}
              bodyClassName={`${CARD_TEXT.card} ${CARD_TEXT.body} ${SUMMARY.warnings}`}
              bodyAttrs={{ 'data-card-sections': '' }}
            >
              <SectionLines section={warning} />
            </PopupCard>
          )}
        </Menu>
      )}
    </>
  )
}
