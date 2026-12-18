import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import TimelineTransport from './TimelineTransport'
import { render } from '../testSupport/render'
import { TRANSPORT_READOUT, TRANSPORT_READOUT_DATED } from '../styles'

type Props = ComponentProps<typeof TimelineTransport>

// The transport is wiring: `utils/timeline.ts` decides every frame, reading
// and axis. What is left to pin is that each control reports to its callback
// and draws the state it is given.
function props(over: Partial<Props> = {}): Props {
  return {
    axis: 'forecast',
    axes: ['forecast'],
    onAxisChange: () => {},
    index: 2,
    frameCount: 5,
    onIndexChange: () => {},
    playing: false,
    onPlayingChange: () => {},
    speed: 1,
    onSpeedChange: () => {},
    readout: 'Tue 14:00',
    readoutDated: false,
    forecastLabel: 'Forecast',
    liftPx: 0,
    desk: true,
    ...over,
  }
}

describe('TimelineTransport', () => {
  // A popup's placement steps around every surface that names itself so
  // (`obstacles` in map/resultsLayer.ts), and the bar stands over the map.
  it('names itself a map overlay, so a popup keeps clear of it', () => {
    const { container } = render(<TimelineTransport {...props()} />)
    expect(container.querySelectorAll('[data-map-overlay]')).toHaveLength(1)
    expect(container.firstElementChild?.hasAttribute('data-map-overlay')).toBe(true)
  })

  // The gap under it is a phone's scale and (i), which a desk keeps in its
  // corner (#1079).
  it('stands on the map\'s inset at a desk, and over the scale on a phone', () => {
    const { container, rerender } = render(<TimelineTransport {...props()} />)
    const bar = container.firstElementChild as HTMLElement
    expect(bar.style.bottom).toBe('12px')
    rerender(<TimelineTransport {...props({ desk: false, liftPx: 100 })} />)
    expect(bar.style.bottom).toBe('148px')
  })

  it('holds room for a date where the window states one', () => {
    const { rerender } = render(<TimelineTransport {...props()} />)
    expect(screen.getByText('Tue 14:00').className).toBe(TRANSPORT_READOUT)
    rerender(<TimelineTransport {...props({ readout: 'Dec 23, 2 PM', readoutDated: true })} />)
    expect(screen.getByText('Dec 23, 2 PM').className).toBe(TRANSPORT_READOUT_DATED)
  })

  it('plays from pause and pauses from play', async () => {
    const onPlayingChange = vi.fn()
    const { user, rerender } = render(<TimelineTransport {...props({ onPlayingChange })} />)
    await user.click(screen.getByRole('button', { name: 'Play the timeline' }))
    expect(onPlayingChange).toHaveBeenLastCalledWith(true)
    rerender(<TimelineTransport {...props({ onPlayingChange, playing: true })} />)
    await user.click(screen.getByRole('button', { name: 'Pause the timeline' }))
    expect(onPlayingChange).toHaveBeenLastCalledWith(false)
  })

  // useTimeline owns the key; the button says so to assistive technology.
  // The speed beside play (TJ, 2026-12-11): its face is the speed, its name
  // says what it is, and a press asks for the next one.
  it('shows the speed beside play and steps it on a press', async () => {
    const onSpeedChange = vi.fn()
    const { user, rerender } = render(<TimelineTransport {...props({ onSpeedChange })} />)
    const button = screen.getByRole('button', { name: 'Playback speed 1×' })
    expect(button.textContent).toBe('1×')
    await user.click(button)
    expect(onSpeedChange).toHaveBeenCalledOnce()
    rerender(<TimelineTransport {...props({ onSpeedChange, speed: 0.5 })} />)
    expect(screen.getByRole('button', { name: 'Playback speed 0.5×' }).textContent).toBe('0.5×')
  })

  it('names Space as the shortcut for the play button', () => {
    render(<TimelineTransport {...props()} />)
    expect(screen.getByRole('button', { name: 'Play the timeline' }).getAttribute('aria-keyshortcuts')).toBe('Space')
  })

  it('scrubs to a frame and reads the position out', () => {
    const onIndexChange = vi.fn()
    render(<TimelineTransport {...props({ onIndexChange })} />)
    const scrubber = screen.getByRole('slider', { name: 'Forecast time' })
    expect(scrubber.getAttribute('max')).toBe('4')
    expect(scrubber.getAttribute('aria-valuetext')).toBe('Tue 14:00')
    fireEvent.change(scrubber, { target: { value: '4' } })
    expect(onIndexChange).toHaveBeenLastCalledWith(4)
  })

  // A phone has no room for the hour beside the slider (record 0463), so it
  // stands inside, once on the well and once on the fill, and one slider still
  // says it aloud.
  it('writes the hour inside the slider on a phone, and beside it at a desk', () => {
    const { container, rerender } = render(<TimelineTransport {...props({ index: 1 })} />)
    expect(screen.getAllByText('Tue 14:00')).toHaveLength(1)
    expect(container.querySelector('[style*="clip-path"]')).toBeNull()
    rerender(<TimelineTransport {...props({ index: 1, desk: false })} />)
    const hours = screen.getAllByText('Tue 14:00')
    expect(hours).toHaveLength(2)
    for (const hour of hours) expect(hour.closest('[aria-hidden="true"]')).toBeTruthy()
    expect((container.querySelector('[style*="clip-path"]') as HTMLElement).style.clipPath).toMatch(/^inset\(0\S* 75% /)
    expect(screen.getByRole('slider', { name: 'Forecast time' }).getAttribute('aria-valuetext')).toBe('Tue 14:00')
  })

  it('names the one axis there is instead of offering a choice', () => {
    render(<TimelineTransport {...props()} />)
    expect(screen.queryByRole('button', { name: /^Switch to/ })).toBeNull()
    expect(screen.getByText('Forecast')).toBeTruthy()
  })

  // One button, as the legend's grid style is (record 0463): it shows the
  // axis playing and its name says what a press does. The other word stands
  // hidden in the same cell, so the bar does not shift on a press.
  it('names the axis playing on a button that swaps it', async () => {
    const onAxisChange = vi.fn()
    const { user, rerender } = render(
      <TimelineTransport {...props({ axes: ['radar', 'forecast'], onAxisChange })} />,
    )
    const swap = screen.getByRole('button', { name: 'Switch to Radar' })
    expect(within(swap).getByText('Forecast').getAttribute('aria-hidden')).toBeNull()
    expect(within(swap).getByText('Radar').getAttribute('aria-hidden')).toBe('true')
    expect(swap.textContent).toContain('\u21c4')
    await user.click(swap)
    expect(onAxisChange).toHaveBeenLastCalledWith('radar')
    rerender(<TimelineTransport {...props({ axes: ['radar', 'forecast'], axis: 'radar', onAxisChange })} />)
    await user.click(screen.getByRole('button', { name: 'Switch to Forecast' }))
    expect(onAxisChange).toHaveBeenLastCalledWith('forecast')
  })
})
