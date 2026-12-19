import { useRef, useState } from 'react'
import { usePopover } from '../hooks/usePopover'
import { CARD_TEXT, SUMMARY } from '../styles'
import type { PointSection } from '../utils/pointReadout'
import { warningWords } from '../utils/results/pickDangers'
import { MapCardSection, SectionMark } from './MapCard'
import Menu, { MenuButton } from './Menu'

interface Props {
  /** The destination, which heads the sheet on a phone. */
  name: string
  /** What it is warned of (`dangerSections`), one at least. */
  warnings: readonly PointSection[]
  /** A phone, whose menus are sheets (record 0136). */
  sheet: boolean
}

/**
 * A destination's warnings in the Summary (#956): one label on the end of its
 * sentence, which names the first and counts the rest, and opens them all as
 * its marker's card says them. One label however many there are, and none
 * where there are none, so a warning costs a card a line at most (the
 * maintainer, 2026-12-18: "space is precious").
 */
export default function PickWarnings({ name, warnings, sheet }: Props) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  // Closed to the hook on a phone, whose sheet places and dismisses itself.
  const { popoverRef, box, closing } = usePopover({ open: open && !sheet, onOpenChange: setOpen, triggerRef })
  const { word, detail, more } = warningWords(warnings)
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
        <SectionMark section={warnings[0]} />
        {/* The spaces are the button's name's: a flex row draws none, and
            without them a screen reader runs the parts together. */}
        <span className={CARD_TEXT.bold}>{word}</span>
        {detail !== null && <> <span>{detail}</span></>}
        {more > 0 && <> <span>+{more}</span></>}
      </MenuButton>
      {(box || (sheet && open)) && (
        <Menu
          box={box}
          popoverRef={popoverRef}
          closing={closing}
          sheet={sheet ? { heading: name, onClose: () => setOpen(false) } : undefined}
        >
          <div
            data-card-sections=""
            className={`${CARD_TEXT.card} ${CARD_TEXT.body} ${sheet ? SUMMARY.warningsSheet : SUMMARY.warnings}`}
          >
            {warnings.map((section) => (
              <div key={section.kind}>
                <MapCardSection section={{ kind: 'layer', key: section.kind, open: true, section }} />
              </div>
            ))}
          </div>
        </Menu>
      )}
    </>
  )
}
