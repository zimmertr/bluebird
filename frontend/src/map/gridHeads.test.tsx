import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMapController } from './controller'
import { createGridHeads } from './gridHeads'
import { mapInputs } from '../testSupport/fixtures'
import { pointer } from '../testSupport/domPopup'
import { render, placeAt } from '../testSupport/render'
import { GRID_AGG_ATTR } from '../utils/popup/popupChrome'

// Two heads of a card's grid, each with the edge that sizes it, wired as
// `MapCardGrid` wires them.
function setup() {
  const onMoveAggregate = vi.fn()
  const heads = createGridHeads(createMapController(mapInputs({ onMoveAggregate })))
  const { container } = render(
    <table>
      <thead>
        <tr>
          {['Min', 'Max'].map((name) => (
            <th key={name} {...{ [GRID_AGG_ATTR]: name }} onPointerDown={(e) => heads.headDown(name, e)}>
              {name}
              <span onPointerDown={(e) => heads.edgeDown(name, e)} />
            </th>
          ))}
        </tr>
      </thead>
    </table>,
  )
  const [min, max] = container.querySelectorAll('th')
  document.elementFromPoint = () => max
  return { heads, onMoveAggregate, min, max }
}

describe('createGridHeads', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'elementFromPoint')
  })

  it("carries a head onto another, and moves the table's column", () => {
    const { onMoveAggregate, min } = setup()
    pointer(min, 'pointerdown', { clientX: 10, clientY: 10 })
    pointer(window, 'pointermove', { clientX: 80, clientY: 10 })
    pointer(window, 'pointerup', { clientX: 80, clientY: 10 })
    expect(onMoveAggregate).toHaveBeenCalledExactlyOnceWith('Min', 'Max')
  })

  it('moves nothing on a press that does not travel', () => {
    const { onMoveAggregate, min } = setup()
    pointer(min, 'pointerdown', { clientX: 10, clientY: 10 })
    pointer(window, 'pointerup', { clientX: 10, clientY: 10 })
    expect(onMoveAggregate).not.toHaveBeenCalled()
  })

  // The edge stands inside its head, which hears the same press.
  it('sizes a column by its edge without carrying it, and redraws once let go', () => {
    const { heads, onMoveAggregate, min } = setup()
    const redraw = vi.fn()
    heads.onResize(redraw)
    placeAt(min, { left: 0, top: 0, width: 50, height: 20 })
    pointer(min.querySelector('span')!, 'pointerdown', { clientX: 50, clientY: 10 })
    pointer(window, 'pointermove', { clientX: 80, clientY: 10 })
    expect(min.style.width).toBe('80px')
    expect(redraw).not.toHaveBeenCalled()
    pointer(window, 'pointermove', { clientX: 900, clientY: 10 })
    pointer(window, 'pointerup', { clientX: 900, clientY: 10 })
    expect(heads.widths()).toEqual({ Min: 160 })
    expect(redraw).toHaveBeenCalledOnce()
    expect(onMoveAggregate).not.toHaveBeenCalled()
  })
})
