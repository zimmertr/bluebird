import { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { afterReact, createCardRoot, flushCards } from './cardRoot'
import { render } from '../testSupport/render'

describe('createCardRoot', () => {
  // A card is measured in the moment it is drawn, so it cannot wait for React
  // to get to it.
  it('has every card on the page when the draw returns', () => {
    const roots = [createCardRoot(), createCardRoot()]
    flushCards(() => roots.forEach((root, i) => root.render(<p>{`card ${i}`}</p>)))
    expect(roots.map((root) => root.element.textContent)).toEqual(['card 0', 'card 1'])
  })

  it('keeps what did not change, so a reader keeps the button they are on', () => {
    const root = createCardRoot()
    const card = (rank: number) => (
      <div>
        <button type="button">Remove</button>
        <span>{rank}</span>
      </div>
    )
    flushCards(() => root.render(card(1)))
    const button = root.element.querySelector('button')
    flushCards(() => root.render(card(2)))
    expect(root.element.querySelector('button')).toBe(button)
    expect(root.element.textContent).toBe('Remove2')
  })

  // The map hears of a new ranking inside the app's effects, where React
  // refuses to flush and says so on the console.
  it('draws from an effect once React has finished it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const root = createCardRoot()
    function App() {
      useEffect(() => {
        afterReact(() => flushCards(() => root.render(<p>ranked</p>)))
      }, [])
      return null
    }
    render(<App />)
    await Promise.resolve()
    expect(root.element.textContent).toBe('ranked')
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('lets the card go after the close, not in it', async () => {
    const root = createCardRoot()
    flushCards(() => root.render(<p>card</p>))
    root.release()
    expect(root.element.textContent).toBe('card')
    await vi.waitFor(() => expect(root.element.textContent).toBe(''))
  })
})
