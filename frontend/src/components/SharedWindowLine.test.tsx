import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import SharedWindowLine from './SharedWindowLine'
import { resultRow } from '../testSupport/fixtures'
import { render } from '../testSupport/render'
import { SHARED_WINDOW } from '../styles'

// The best window most rows share, named over the table (PR 1048, task 8).
describe('the shared best window', () => {
  const at = (hour: number) => new Date(2026, 11, 12, hour).getTime()
  const best = (from: number, to: number) => ({ best_start_ms: at(from), best_end_ms: at(to) })
  const place = (n: number, from: number, to: number) => resultRow({ name: `Peak ${n}`, latitude: 46 + n, ...best(from, to) })
  const NO_TIMES: number[] = []

  it('names the stretch most rows share', () => {
    render(<SharedWindowLine results={[place(1, 8, 16), place(2, 8, 16)]} pointSample={false} times={NO_TIMES} />)
    // The key semibold in the ink with its colon, the window regular in the
    // line's quieter ink, as every key and value (TJ, 2026-11-03 and 2026-12-11).
    const key = screen.getByText('Best windows mostly:')
    expect(key.className).toBe(SHARED_WINDOW.key)
    expect(key.parentElement!.className).toBe(SHARED_WINDOW.line)
    expect(key.parentElement!.textContent).toBe('Best windows mostly: Sat, 8 AM to 4 PM')
  })

  it('names none where the rows share none, or for a single hour', () => {
    const { rerender } = render(
      <SharedWindowLine results={[place(1, 8, 16), place(2, 9, 17), place(3, 10, 18)]} pointSample={false} times={NO_TIMES} />,
    )
    expect(screen.queryByText(/^Best windows mostly/)).toBeNull()
    rerender(<SharedWindowLine results={[place(1, 8, 16), place(2, 8, 16)]} pointSample times={NO_TIMES} />)
    expect(screen.queryByText(/^Best windows mostly/)).toBeNull()
  })
})
