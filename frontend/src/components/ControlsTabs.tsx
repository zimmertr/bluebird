import { useRef, type KeyboardEvent } from 'react'
import { PANEL_SECTIONS, SECTION_NAME, type PanelSectionId, controlsPanelId, controlsTabId } from '../utils/controlsSummary'
import { CONTROLS_SHEET } from '../styles'

interface Props {
  tab: PanelSectionId
  onPick: (id: PanelSectionId) => void
}

/**
 * The three tabs at the top of a phone's Controls sheet (record 0427), one to
 * a section of the panel: a desk has the height to show all three under their
 * own headings, and a phone showed one scroll of nearly two screens. One Tab
 * stop for the three, which the arrow keys, Home and End move along, picking
 * as they go: every panel is mounted, so picking one costs nothing.
 */
export default function ControlsTabs({ tab, onPick }: Props) {
  const listRef = useRef<HTMLDivElement>(null)

  function onKeyDown(e: KeyboardEvent) {
    const at = PANEL_SECTIONS.indexOf(tab)
    const last = PANEL_SECTIONS.length - 1
    const to =
      e.key === 'ArrowRight' ? (at === last ? 0 : at + 1)
      : e.key === 'ArrowLeft' ? (at === 0 ? last : at - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (to === null) return
    e.preventDefault()
    onPick(PANEL_SECTIONS[to])
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[to]?.focus()
  }

  return (
    <div ref={listRef} role="tablist" aria-label="Controls" onKeyDown={onKeyDown} className={CONTROLS_SHEET.tabs}>
      {PANEL_SECTIONS.map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={controlsTabId(id)}
          aria-selected={id === tab}
          aria-controls={controlsPanelId(id)}
          tabIndex={id === tab ? 0 : -1}
          onClick={() => onPick(id)}
          className={`${CONTROLS_SHEET.tab} ${id === tab ? CONTROLS_SHEET.tabOn : CONTROLS_SHEET.tabOff}`}
        >
          {SECTION_NAME[id]}
        </button>
      ))}
    </div>
  )
}
