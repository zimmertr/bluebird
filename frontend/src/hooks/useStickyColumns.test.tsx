import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { useRef } from 'react'
import { useStickyColumns } from './useStickyColumns'
import { STICK_ATTR } from '../utils/tableColumns'

// The stuck header cells are measured and each one's offset set on the table
// (record 0397). jsdom lays nothing out, so each cell states its width and
// whether it sticks here, where Tailwind's classes would say so in a browser.
function Table({ cells }: { cells: { kind: string; width: number; sticky: boolean }[] }) {
  const ref = useRef<HTMLTableElement>(null)
  useStickyColumns(ref, cells.map((c) => c.kind).join(','))
  return (
    <table ref={ref}>
      <thead>
        <tr>
          {cells.map((c) => (
            <th
              key={c.kind}
              {...{ [STICK_ATTR]: c.kind }}
              style={{ position: c.sticky ? 'sticky' : 'static' }}
              ref={(el) => {
                if (el) el.getBoundingClientRect = () => ({ width: c.width }) as DOMRect
              }}
            />
          ))}
        </tr>
      </thead>
    </table>
  )
}

describe('useStickyColumns', () => {
  it('stands each stuck column after the stuck ones before it', () => {
    const { container } = render(
      <Table
        cells={[
          { kind: 'box', width: 28, sticky: true },
          { kind: 'rank', width: 32, sticky: true },
          { kind: 'name', width: 140, sticky: true },
          { kind: 'score', width: 90, sticky: true },
        ]}
      />,
    )
    const table = container.querySelector('table')!
    expect(table.style.getPropertyValue('--stick-rank')).toBe('28px')
    expect(table.style.getPropertyValue('--stick-name')).toBe('60px')
    expect(table.style.getPropertyValue('--stick-score')).toBe('200px')
  })

  // A phone sticks the name alone, so it stands at the left edge.
  it('stands the name at 0 where nothing before it sticks', () => {
    const { container } = render(
      <Table
        cells={[
          { kind: 'box', width: 28, sticky: false },
          { kind: 'rank', width: 32, sticky: false },
          { kind: 'name', width: 122, sticky: true },
          { kind: 'score', width: 90, sticky: false },
        ]}
      />,
    )
    expect(container.querySelector('table')!.style.getPropertyValue('--stick-name')).toBe('0px')
  })
})
