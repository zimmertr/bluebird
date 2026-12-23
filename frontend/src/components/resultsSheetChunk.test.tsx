import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

// The sheet itself is not under test: what is, is when its module is asked
// for and what the hook answers meanwhile.
const asked = vi.fn()
let fail: Error | null = null
vi.mock('./ResultsSheet', () => {
  asked()
  if (fail) throw fail
  return { default: () => null }
})

// Each case on a fresh copy of the module, whose fetch has never run.
async function fresh() {
  vi.resetModules()
  return import('./resultsSheetChunk')
}

describe('useResultsSheetChunk', () => {
  beforeEach(() => {
    asked.mockClear()
    fail = null
  })

  // A visit that names no destination never downloads the results (#1117).
  it('asks for nothing until the results are wanted', async () => {
    const { useResultsSheetChunk } = await fresh()
    const { result } = renderHook(() => useResultsSheetChunk(false))
    await Promise.resolve()
    expect(result.current).toBe(false)
    expect(asked).not.toHaveBeenCalled()
  })

  it('starts the fetch once they are wanted, and answers true when the module is in hand', async () => {
    const { useResultsSheetChunk } = await fresh()
    const { result, rerender } = renderHook(({ wanted }) => useResultsSheetChunk(wanted), {
      initialProps: { wanted: false },
    })
    rerender({ wanted: true })
    expect(result.current).toBe(false)
    await waitFor(() => expect(result.current).toBe(true))
    expect(asked).toHaveBeenCalledTimes(1)
    // It stays in hand when nothing is listed any more.
    rerender({ wanted: false })
    expect(result.current).toBe(true)
  })

  // A caller that knows the results are coming (the tour) fetches first, and
  // the hook then answers true from its first render.
  it('answers true at once when the module was fetched before', async () => {
    const { loadResultsSheet, useResultsSheetChunk } = await fresh()
    await loadResultsSheet()
    const { result } = renderHook(() => useResultsSheetChunk(true))
    expect(result.current).toBe(true)
  })

  // A failed fetch reaches the root boundary, the way a rejected lazy does.
  it('throws a failed fetch in render', async () => {
    fail = new Error('chunk gone')
    const { useResultsSheetChunk } = await fresh()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    let thrown: unknown = null
    const { rerender } = renderHook(() => {
      try {
        return useResultsSheetChunk(true)
      } catch (caught) {
        thrown = caught
        return false
      }
    })
    await waitFor(() => {
      rerender()
      expect(thrown).not.toBeNull()
    })
    error.mockRestore()
  })
})
