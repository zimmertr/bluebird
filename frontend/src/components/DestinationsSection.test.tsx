import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import DestinationsSection from './DestinationsSection'
import { render } from '../testSupport/render'
import { place } from '../testSupport/fixtures'
import { PRESET_LISTS, PRESET_REGIONS } from '../utils/presetLists'
import { MAX_AREAS } from '../utils/drawGeometry'
import { STARRED_LISTS_KEY } from '../utils/viewPrefs'
import { AREA_NAME_FIELD, DESTINATION_ADD, DESTINATION_FIELD, DISABLED, DESTINATION_PART, DESTINATION_PHONE_CHIP, KIND_PILL } from '../styles'
import type { DiscoveryType, GeoPolygon } from '../types'

// The section's own behavior (records 0355 and 0451): the three buttons, the
// hint line while nothing is added, the parts Area and Coordinates open and
// close, what is added, the draw readout while an area is drawn, the kinds
// the areas look for, and the coordinates box, which frames a paste but never
// a keystroke.

type Props = ComponentProps<typeof DestinationsSection>

function props(over: Partial<Props> = {}): Props {
  const noop = () => {}
  return {
    areas: [],
    areaNames: [],
    editingArea: null,
    draftName: '',
    onDraftNameChange: noop,
    areaKm2s: [],
    drawing: false,
    drawPointCount: 0,
    onStartArea: noop,
    onEditArea: noop,
    onRemoveArea: noop,
    onFinishDrawing: noop,
    onCancelDrawing: noop,
    areaTooLarge: false,
    draftAreaKm2: null,
    maxAreaKm2: 100_000,
    onPointAtMapPois: noop,
    onFocusSearch: noop,
    destinationTypes: ['peak'],
    setDestinationTypes: noop,
    includeUnnamedPeaks: false,
    setIncludeUnnamedPeaks: noop,
    presetLists: { ids: [], add: noop, remove: noop },
    customCsv: '',
    setCustomCsv: noop,
    parsedCount: 0,
    onCsvPasted: noop,
    places: [],
    onRemovePlace: noop,
    onFramePlace: noop,
    ...over,
  }
}

const AREA: GeoPolygon = { type: 'Polygon', coordinates: [[[-121.9, 47.4], [-121.7, 47.4], [-121.7, 47.55], [-121.9, 47.4]]] }
// One finished area a search can use: the kinds stand under it, live.
const ONE_AREA = { areas: [AREA], areaKm2s: [453.2] } as const

const coordinates = () => screen.getByRole('textbox', { name: /^Custom destination coordinates/ })
const noBox = () => screen.queryByRole('textbox', { name: /^Custom destination coordinates/ }) === null
const byList = () => screen.getByRole('button', { name: /^Search by list/ })
const byArea = () => screen.getByRole('button', { name: /^Search by area/ }) as HTMLButtonElement
const byCoordinates = () => screen.getByRole('button', { name: 'Coordinates' })
const byDraw = () => screen.getByRole('button', { name: 'Draw' }) as HTMLButtonElement
// The parts on screen, by name, in order.
const parts = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent)
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
// The box stands once Coordinates is pressed (TJ, 2026-12-11).
async function openBox(user: ReturnType<typeof render>['user']) {
  await user.click(byCoordinates())
}
// A list's row in the menu, named by its name and its peak count, and its
// region's heading, which opens the rows (#848). A heading stands under the
// headings above it, so opening one opens each of those first (#892).
const peaks = (count: number) => `${count} ${count === 1 ? 'peak' : 'peaks'}`
const listRow = (list: (typeof PRESET_LISTS)[number]) =>
  screen.getByRole('button', { name: `${list.name} ${peaks(list.peaks)}` })
const pathTo = (region: string): string[] => {
  const parent = PRESET_REGIONS.find((each) => each.name === region)?.parent ?? null
  return parent === null ? [region] : [...pathTo(parent), region]
}
const holdsLists = (region: string): boolean =>
  PRESET_LISTS.some((list) => list.region === region) ||
  PRESET_REGIONS.some((each) => each.parent === region && holdsLists(each.name))
async function openRegion(user: ReturnType<typeof render>['user'], region: string) {
  for (const name of pathTo(region)) {
    const heading = screen.getByRole('button', { name: new RegExp(`^${name} \\d+ lists?$`) })
    if (heading.getAttribute('aria-expanded') !== 'true') await user.click(heading)
  }
}

describe('DestinationsSection', () => {
  describe('the three ways to add', () => {
    // Each is its word alone, List, Area and Coordinates (TJ, 2026-12-11),
    // before anything is added and after (PR 1048), its name holding that
    // word, and the empty box holds the hint until something is added in its
    // place (record 0451).
    it('offers List, Area and Coordinates, with the hint in the empty box until anything is added', () => {
      const hint = 'Add by list, area, coordinates, search, or select from the map.'
      const faces = () => [byList().textContent, byArea().textContent, byCoordinates().textContent]
      const { rerender } = render(<DestinationsSection {...props()} />)
      expect(faces()).toEqual(['List', 'Area', 'Coordinates'])
      expect(byCoordinates().parentElement!.className).toBe(DESTINATION_ADD.row)
      expect(screen.getByRole('button', { name: hint }).className).toBe(DESTINATION_FIELD.empty)
      expect(screen.getByRole('heading', { name: 'Added' })).toBeTruthy()
      rerender(<DestinationsSection {...props(ONE_AREA)} />)
      expect(faces()).toEqual(['List', 'Area', 'Coordinates'])
      expect(screen.queryByText(hint)).toBeNull()
    })

    // The empty box alone glows the map's places (PR 1048, where the whole
    // section did), and the glow goes with it.
    it('glows the map\'s places while the empty box is hovered, and only then', async () => {
      const onPointAtMapPois = vi.fn()
      const { user, rerender } = render(<DestinationsSection {...props({ onPointAtMapPois })} />)
      await user.hover(byList())
      expect(onPointAtMapPois).not.toHaveBeenCalledWith(true)
      await user.hover(screen.getByText('Add by list, area, coordinates, search, or select from the map.'))
      expect(onPointAtMapPois).toHaveBeenLastCalledWith(true)
      rerender(<DestinationsSection {...props({ onPointAtMapPois, places: [place()] })} />)
      expect(onPointAtMapPois).toHaveBeenLastCalledWith(false)
    })

    // It looks like a field, and the map's search bar is where a name is
    // typed, so a press hands the search the keyboard (TJ, 2026-12-16).
    it('hands the map\'s search the keyboard from the empty box', async () => {
      const onFocusSearch = vi.fn()
      const { user } = render(<DestinationsSection {...props({ onFocusSearch })} />)
      await user.click(screen.getByRole('button', { name: 'Add by list, area, coordinates, search, or select from the map.' }))
      expect(onFocusSearch).toHaveBeenCalledOnce()
    })

    // Each opens its part under its own name and closes it on the next press
    // (TJ, 2026-12-16), in the buttons' order whichever came first, under
    // Added, which always stands.
    // The coordinates open inside Added, under what else is added, in place
    // of its empty line (TJ, 2026-12-16).
    it('opens and closes the parts from Area and Coordinates, the coordinates inside Added', async () => {
      const { user } = render(<DestinationsSection {...props()} />)
      const hint = () => screen.queryByRole('button', { name: 'Add by list, area, coordinates, search, or select from the map.' })
      expect(parts()).toEqual(['Added'])
      expect([byArea(), byCoordinates()].map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'false'])
      await user.click(byCoordinates())
      await user.click(byArea())
      expect(parts()).toEqual(['Added', 'Area'])
      expect([byArea(), byCoordinates()].map((b) => b.getAttribute('aria-expanded'))).toEqual(['true', 'true'])
      expect(hint()).toBeNull()
      const box = coordinates().closest(`[class="${DESTINATION_FIELD.frame}"]`)!
      expect(follows(screen.getByRole('heading', { name: 'Added' }), box)).toBe(true)
      expect(follows(box, screen.getByRole('heading', { name: 'Area' }))).toBe(true)
      // The box's last part, with no heading of its own (TJ, 2026-12-16).
      expect(within(box as HTMLElement).queryByRole('heading')).toBeNull()
      await user.click(byArea())
      await user.click(byCoordinates())
      expect(parts()).toEqual(['Added'])
      expect(noBox()).toBe(true)
      expect(hint()).toBeTruthy()
    })

    // Area opens its part and starts nothing: the press that draws is in it,
    // beside the kinds, which can be picked first (TJ, 2026-12-16).
    it('starts an area from Draw, and offers no new one at the cap', async () => {
      const onStartArea = vi.fn()
      const { user, rerender } = render(<DestinationsSection {...props({ onStartArea })} />)
      await user.click(byArea())
      expect(onStartArea).not.toHaveBeenCalled()
      await user.click(byDraw())
      expect(onStartArea).toHaveBeenCalledOnce()
      const full = Array.from({ length: MAX_AREAS }, () => AREA)
      rerender(<DestinationsSection {...props({ areas: full, areaKm2s: full.map(() => 1) })} />)
      expect(byDraw().disabled).toBe(true)
    })

    it('adds a list from the menu, under its region', async () => {
      const add = vi.fn()
      const list = PRESET_LISTS[0]
      const { user } = render(<DestinationsSection {...props({ presetLists: { ids: [], add, remove: vi.fn() } })} />)
      expect(byList().getAttribute('aria-haspopup')).toBe('dialog')
      await user.click(byList())
      await openRegion(user, list.region)
      await user.click(listRow(list))
      expect(add).toHaveBeenCalledExactlyOnceWith(list.id)
      expect(noBox()).toBe(true)
    })

    // The menu opens on the headings no heading stands over, A to Z, and a
    // heading with no list under it is not drawn. The reader's own
    // coordinates are a button of their own now (TJ, 2026-12-11).
    it('offers every list under its region, and no coordinates row', async () => {
      const { user } = render(<DestinationsSection {...props()} />)
      await user.click(byList())
      const under = (parent: string | null) =>
        PRESET_REGIONS.filter((region) => region.parent === parent && holdsLists(region.name)).map((region) => region.name)
      const top = under(null)
      expect(screen.getAllByRole('button', { name: /\d+ lists?$/ }).map((b) => b.textContent!.replace(/ \d+ lists?$/, ''))).toEqual(
        top.length === 1 ? [top[0], ...under(top[0])] : top,
      )
      const region = PRESET_LISTS[0].region
      await openRegion(user, region)
      const rows = within(screen.getByRole('group', { name: region })).getAllByRole('button', { name: /\d+ peaks?$/ })
      expect(rows.map((b) => b.textContent)).toEqual(
        PRESET_LISTS.filter((list) => list.region === region).map((list) => `${list.name} ${peaks(list.peaks)}`),
      )
      expect(screen.queryByRole('button', { name: 'Custom coordinates' })).toBeNull()
    })

    // A star is this browser's habit (#848): it is kept across a reload, and
    // the starred list stands first under Starred.
    it('keeps a starred list in this browser and shows it first', async () => {
      const list = PRESET_LISTS[0]
      const { user, unmount } = render(<DestinationsSection {...props()} />)
      await user.click(byList())
      await openRegion(user, list.region)
      await user.click(screen.getByRole('button', { name: `Star ${list.name}` }))
      expect(JSON.parse(localStorage.getItem(STARRED_LISTS_KEY)!)).toEqual([list.id])
      unmount()
      const again = render(<DestinationsSection {...props()} />)
      await again.user.click(byList())
      const starredGroup = screen.getByRole('group', { name: 'Starred' })
      expect(within(starredGroup).getByRole('button', { name: `${list.name} ${peaks(list.peaks)}` })).toBeTruthy()
      await again.user.click(within(starredGroup).getByRole('button', { name: `Star ${list.name}` }))
      expect(localStorage.getItem(STARRED_LISTS_KEY)).toBeNull()
    })
  })

  describe('the chips', () => {
    const chipNames = () =>
      screen.getAllByRole('button', { name: /^Remove / }).map((b) => b.getAttribute('aria-label')!.replace(/^Remove /, ''))

    // Lists first, then the areas, the places and the reader's own
    // coordinates as one thing, each with its ×, over the parts the buttons
    // opened (TJ, 2026-12-16).
    it('names every list, area and place, each with its count or size', () => {
      const list = PRESET_LISTS[0]
      render(
        <DestinationsSection
          {...props({
            ...ONE_AREA,
            presetLists: { ids: [list.id], add: vi.fn(), remove: vi.fn() },
            customCsv: '1,2',
            parsedCount: 1,
            places: [place()],
          })}
        />,
      )
      // The rows stand open in the box, so there is no chip for them.
      expect(chipNames()).toEqual([list.name, 'Area 1', 'Mount Baker'])
      expect(parts()).toEqual(['Added', 'Area'])
      expect(coordinates()).toBeTruthy()
      // The count or size follows the name with no mark between (PR 1048),
      // in the box that stands only with a chip in it.
      expect(screen.getByText(String(list.peaks)).previousSibling?.textContent).toBe(' ')
      expect(screen.getByRole('button', { name: 'Area 1 ~453 km²' })).toBeTruthy()
      expect(document.body.textContent).not.toContain('·')
    })

    it('removes each from its own ×', async () => {
      const list = PRESET_LISTS[0]
      const remove = vi.fn()
      const onRemoveArea = vi.fn()
      const onRemovePlace = vi.fn()
      const setCustomCsv = vi.fn()
      const baker = place()
      const { user } = render(
        <DestinationsSection
          {...props({
            areas: [AREA, AREA],
            areaKm2s: [10, 20],
            presetLists: { ids: [list.id], add: vi.fn(), remove },
            customCsv: '1,2',
            setCustomCsv,
            places: [baker],
            onRemoveArea,
            onRemovePlace,
          })}
        />,
      )
      await user.click(screen.getByRole('button', { name: `Remove ${list.name}` }))
      expect(remove).toHaveBeenCalledExactlyOnceWith(list.id)
      await user.click(screen.getByRole('button', { name: 'Remove Area 2' }))
      expect(onRemoveArea).toHaveBeenCalledExactlyOnceWith(1)
      await user.click(screen.getByRole('button', { name: 'Remove Mount Baker' }))
      expect(onRemovePlace).toHaveBeenCalledExactlyOnceWith(baker.lat, baker.lon)
      // Their chip stands while their box is shut.
      await user.click(byCoordinates())
      await user.click(screen.getByRole('button', { name: 'Remove Coordinates' }))
      expect(setCustomCsv).toHaveBeenCalledExactlyOnceWith('')
    })

    // A closed box is still part of the analysis, so its chip stands and opens
    // it again in the chip's place, the keyboard going to the Coordinates
    // button rather than into the box (record 0451).
    it('opens the coordinates from their chip, in its place', async () => {
      const { user } = render(<DestinationsSection {...props({ customCsv: '1,2', parsedCount: 1 })} />)
      await user.click(byCoordinates())
      expect(noBox()).toBe(true)
      await user.click(screen.getByRole('button', { name: '1, 2' }))
      expect(coordinates()).toBeTruthy()
      expect(screen.queryByRole('button', { name: '1, 2' })).toBeNull()
      expect(document.activeElement).toBe(byCoordinates())
    })

    // One row is that row, its name or else its pair, and more are their
    // count after a colon, since a hundred rows cannot be a hundred chips
    // (TJ, 2026-12-16).
    it('names one row by its own name, and more by their count', async () => {
      const setCustomCsv = vi.fn()
      const { user, rerender } = render(<DestinationsSection {...props({ customCsv: '48.62334, -120.44232,foobar', parsedCount: 1, setCustomCsv })} />)
      await user.click(byCoordinates())
      expect(screen.getByRole('button', { name: 'foobar' })).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Remove foobar' }))
      expect(setCustomCsv).toHaveBeenCalledExactlyOnceWith('')
      rerender(<DestinationsSection {...props({ customCsv: '48.6,-120.4', parsedCount: 1 })} />)
      expect(screen.getByRole('button', { name: '48.6, -120.4' })).toBeTruthy()
      rerender(<DestinationsSection {...props({ customCsv: '48.6,-120.4\n47.1,-121.2', parsedCount: 2 })} />)
      expect(screen.getByRole('button', { name: 'Coordinates: 2' })).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Remove Coordinates' })).toBeTruthy()
    })

    // Clear all stands beside Added once there are two chips, and takes every
    // chip's × at once, the areas from the last.
    it('clears every chip at once, offered with two or more', async () => {
      const list = PRESET_LISTS[0]
      const remove = vi.fn()
      const onRemoveArea = vi.fn()
      const onRemovePlace = vi.fn()
      const setCustomCsv = vi.fn()
      const baker = place()
      const { user, rerender } = render(<DestinationsSection {...props({ places: [baker] })} />)
      expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull()
      rerender(
        <DestinationsSection
          {...props({
            areas: [AREA, AREA],
            areaKm2s: [10, 20],
            presetLists: { ids: [list.id], add: vi.fn(), remove },
            customCsv: '1,2',
            setCustomCsv,
            places: [baker],
            onRemoveArea,
            onRemovePlace,
          })}
        />,
      )
      const clear = screen.getByRole('button', { name: 'Clear all' })
      expect(clear.className).toBe(DESTINATION_PART.clear)
      expect(clear.parentElement).toBe(screen.getByRole('heading', { name: 'Added' }).parentElement)
      expect(screen.getByText(list.name).closest(`[class="${DESTINATION_FIELD.chips}"]`)).toBeTruthy()
      await user.click(clear)
      expect(remove).toHaveBeenCalledExactlyOnceWith(list.id)
      expect(onRemoveArea.mock.calls).toEqual([[1], [0]])
      expect(onRemovePlace).toHaveBeenCalledExactlyOnceWith(baker.lat, baker.lon)
      expect(setCustomCsv).toHaveBeenCalledExactlyOnceWith('')
    })

    // Pressing an area's chip opens it for editing (TJ, 2026-11-17), and a
    // place's goes to it on the map. Neither presses while an area is drawn.
    it('edits an area and goes to a place from their chips', async () => {
      const onEditArea = vi.fn()
      const onFramePlace = vi.fn()
      const baker = place()
      const { user, rerender } = render(
        <DestinationsSection {...props({ ...ONE_AREA, places: [baker], onEditArea, onFramePlace })} />,
      )
      await user.click(screen.getByRole('button', { name: 'Area 1 ~453 km²' }))
      expect(onEditArea).toHaveBeenCalledExactlyOnceWith(0)
      await user.click(screen.getByRole('button', { name: 'Mount Baker' }))
      expect(onFramePlace).toHaveBeenCalledExactlyOnceWith(baker)
      rerender(<DestinationsSection {...props({ ...ONE_AREA, drawing: true, onEditArea })} />)
      expect(screen.queryByRole('button', { name: 'Area 1 ~453 km²' })).toBeNull()
    })

    // A ×'s chip goes with the press, so the keyboard lands on the first add
    // button rather than the body (#576).
    it('hands the keyboard to Search by list when a chip goes', async () => {
      const { user, rerender } = render(<DestinationsSection {...props({ places: [place()] })} />)
      await user.click(screen.getByRole('button', { name: 'Remove Mount Baker' }))
      rerender(<DestinationsSection {...props()} />)
      expect(document.activeElement).toBe(byList())
    })

    // The search is the map's bar at every width (PR 1048), so the section
    // holds no field, and the chips' box stands only once there is a chip.
    it('holds no search, and draws the chips\' box only with a chip in it', () => {
      const { container, rerender } = render(<DestinationsSection {...props()} />)
      expect(screen.queryByRole('combobox')).toBeNull()
      expect(container.querySelector('[class*="flex-wrap"]')).toBeNull()
      rerender(<DestinationsSection {...props({ places: [place()] })} />)
      expect(screen.getByRole('button', { name: 'Remove Mount Baker' })).toBeTruthy()
    })
  })

  describe('drawing an area', () => {
    // The approved readout (record 0355): what to do, how far the ring is
    // from an area, then both ways to finish.
    it('says what to do, then counts to three, then names both ways to finish', () => {
      const { rerender } = render(<DestinationsSection {...props({ drawing: true })} />)
      expect(screen.getByText('Press the map to place points')).toBeTruthy()
      rerender(<DestinationsSection {...props({ drawing: true, drawPointCount: 2 })} />)
      expect(screen.getByText('2 of 3 points placed')).toBeTruthy()
      rerender(<DestinationsSection {...props({ drawing: true, drawPointCount: 4, draftAreaKm2: 779 })} />)
      expect(screen.getByText('4 points placed. Press Done or Analyze.')).toBeTruthy()
    })

    // The count and the area share one line (#687), at the right of the
    // part's name, where they come and go without moving anything (TJ,
    // 2026-12-16). Past the cap the size says so, alone.
    it("puts the count and the area beside the part's name, the size alone past the cap", () => {
      const { rerender } = render(<DestinationsSection {...props({ drawing: true, drawPointCount: 3, draftAreaKm2: 779 })} />)
      const counter = screen.getByText('3 points placed. Press Done or Analyze.')
      const area = screen.getByText('~779 km²')
      expect(area.parentElement).toBe(counter.parentElement)
      expect(area.parentElement!.parentElement).toBe(screen.getByRole('heading', { name: 'Area' }).parentElement)
      expect(area.parentElement!.className).toContain('whitespace-nowrap')
      rerender(
        <DestinationsSection {...props({ drawing: true, drawPointCount: 4, draftAreaKm2: 120_000, areaTooLarge: true })} />,
      )
      expect(screen.getByText(/~120,000 km² \(max 100,000 km²\)/)).toBeTruthy()
      expect(screen.queryByText(/points placed/)).toBeNull()
    })

    it('warns a large area that is still under the cap', () => {
      render(<DestinationsSection {...props({ drawing: true, drawPointCount: 4, draftAreaKm2: 50_000 })} />)
      expect(screen.getByText('Large polygon areas may be slow and hit limits.')).toBeTruthy()
    })

    // Draw, Done, Cancel and the name stand from the moment Area opens, the
    // ones that cannot act yet greyed, so drawing moves nothing (TJ,
    // 2026-12-16). Done waits for three points, and Cancel is the way out at
    // any count. The add buttons stay, Area greyed while its part is in use.
    it('stands Draw, Done and Cancel together, greying what cannot act yet', async () => {
      const onFinishDrawing = vi.fn()
      const onCancelDrawing = vi.fn()
      const done = () => screen.getByRole('button', { name: 'Done' }) as HTMLButtonElement
      const cancel = () => screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement
      const name = () => screen.getByRole('textbox', { name: 'Area name' }) as HTMLInputElement
      const off = () => [byDraw(), done(), cancel(), name()].map((el) => el.disabled)
      const { user, rerender } = render(<DestinationsSection {...props({ onFinishDrawing, onCancelDrawing })} />)
      await user.click(byArea())
      expect(off()).toEqual([false, true, true, true])
      expect(byDraw().parentElement!.className).toBe(DESTINATION_ADD.draw)
      rerender(<DestinationsSection {...props({ drawing: true, drawPointCount: 2, onFinishDrawing, onCancelDrawing })} />)
      expect(off()).toEqual([true, true, false, false])
      expect([byList(), byArea(), byCoordinates()].map((b) => (b as HTMLButtonElement).disabled)).toEqual([false, true, false])
      await user.click(cancel())
      expect(onCancelDrawing).toHaveBeenCalledOnce()
      rerender(<DestinationsSection {...props({ drawing: true, drawPointCount: 3, onFinishDrawing, onCancelDrawing })} />)
      await user.click(screen.getByRole('button', { name: 'Done' }))
      expect(onFinishDrawing).toHaveBeenCalledOnce()
    })

    // An area's name (record 0384): a field over Done and Cancel, its
    // placeholder the number the area would have, and Enter in it Done once
    // the ring can be one.
    it("names the area open for editing, Enter in its field being Done", async () => {
      const onDraftNameChange = vi.fn()
      const onFinishDrawing = vi.fn()
      const { user, rerender } = render(
        <DestinationsSection
          {...props({ ...ONE_AREA, drawing: true, drawPointCount: 2, onDraftNameChange, onFinishDrawing })}
        />,
      )
      const field = screen.getByRole('textbox', { name: 'Area name' }) as HTMLInputElement
      expect(field.placeholder).toBe('Area 2')
      expect(field.className).toBe(`${AREA_NAME_FIELD} ${DISABLED} my-2`)
      await user.type(field, 'F')
      expect(onDraftNameChange).toHaveBeenLastCalledWith('F')
      await user.type(field, '{Enter}')
      expect(onFinishDrawing).not.toHaveBeenCalled()
      rerender(
        <DestinationsSection
          {...props({ ...ONE_AREA, drawing: true, drawPointCount: 3, editingArea: 0, draftName: 'Foobar', onFinishDrawing })}
        />,
      )
      expect((screen.getByRole('textbox', { name: 'Area name' }) as HTMLInputElement).placeholder).toBe('Area 1')
      await user.type(screen.getByRole('textbox', { name: 'Area name' }), '{Enter}')
      expect(onFinishDrawing).toHaveBeenCalledOnce()
    })

    // A named area's chip, its × and the collapsed line say its name.
    it('shows a named area by its name', () => {
      render(<DestinationsSection {...props({ ...ONE_AREA, areaNames: ['Foobar'] })} />)
      expect(screen.getByRole('button', { name: 'Foobar ~453 km²' })).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Remove Foobar' })).toBeTruthy()
    })

    // Draw greys under the press that starts the mode, so Cancel, the first
    // that can act, takes the keyboard, and Draw takes it back as the mode
    // ends and Cancel greys (#576).
    it('hands the keyboard to Cancel on starting an area, and back to Draw on ending it', async () => {
      const { user, rerender } = render(<DestinationsSection {...props()} />)
      await user.click(byArea())
      await user.click(byDraw())
      rerender(<DestinationsSection {...props({ drawing: true })} />)
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
      rerender(<DestinationsSection {...props()} />)
      expect(document.activeElement).toBe(byDraw())
      expect(parts()).toEqual(['Added', 'Area'])
    })
  })

  describe('the kinds the areas find', () => {
    const typeBoxes = () =>
      ['Peaks', 'Crags', 'Lakes', 'Trailheads', 'Unnamed peaks'].map(
        (name) => screen.getByRole('checkbox', { name }) as HTMLInputElement,
      )

    // They can be picked before there is an area. A share link's area and one
    // being drawn open the part without a press.
    it('stands under Area, live before there is an area, and opens for one drawn or restored', async () => {
      const { user, unmount, rerender } = render(<DestinationsSection {...props()} />)
      expect(screen.queryByRole('checkbox', { name: 'Peaks' })).toBeNull()
      await user.click(byArea())
      expect(typeBoxes().some((b) => b.disabled)).toBe(false)
      await user.click(byArea())
      rerender(<DestinationsSection {...props({ drawing: true })} />)
      expect(parts()).toEqual(['Added', 'Area'])
      expect(byDraw().disabled).toBe(true)
      unmount()
      render(<DestinationsSection {...props(ONE_AREA)} />)
      expect(screen.getByRole('checkbox', { name: 'Peaks' })).toBeTruthy()
      expect(byDraw()).toBeTruthy()
    })

    it('adds and removes a kind from the set, Crags between Peaks and Lakes', async () => {
      const setDestinationTypes = vi.fn()
      const { user } = render(<DestinationsSection {...props({ ...ONE_AREA, setDestinationTypes })} />)
      const labels = screen
        .getAllByRole('checkbox')
        .filter((box) => (box as HTMLInputElement).name === 'destination_types')
        .map((box) => box.closest('label')?.textContent)
      expect(labels).toEqual(['Peaks', 'Crags', 'Lakes', 'Trailheads'])
      await user.click(screen.getByRole('checkbox', { name: 'Lakes' }))
      expect(setDestinationTypes).toHaveBeenLastCalledWith(['peak', 'lake'])
      await user.click(screen.getByRole('checkbox', { name: 'Peaks' }))
      expect(setDestinationTypes).toHaveBeenLastCalledWith([])
    })

    // Shift reaches every kind from the last pressed to this one, as every
    // checkbox group in the app does (record 0209, #801).
    it('ticks and unticks every kind between the last press and a Shift-click', () => {
      const setDestinationTypes = vi.fn()
      const page = (types: DiscoveryType[]) => (
        <DestinationsSection {...props({ ...ONE_AREA, destinationTypes: types, setDestinationTypes })} />
      )
      const { rerender } = render(page([]))
      fireEvent.click(screen.getByRole('checkbox', { name: 'Peaks' }))
      expect(setDestinationTypes).toHaveBeenLastCalledWith(['peak'])
      rerender(page(['peak']))
      fireEvent.click(screen.getByRole('checkbox', { name: 'Trailheads' }), { shiftKey: true })
      expect(setDestinationTypes).toHaveBeenLastCalledWith(['peak', 'crag', 'lake', 'trailhead'])
      rerender(page(['peak', 'crag', 'lake', 'trailhead']))
      fireEvent.click(screen.getByRole('checkbox', { name: 'Trailheads' }))
      rerender(page(['peak', 'crag', 'lake']))
      fireEvent.click(screen.getByRole('checkbox', { name: 'Crags' }), { shiftKey: true })
      expect(setDestinationTypes).toHaveBeenLastCalledWith(['peak'])
    })

    // The kinds stay live while an area is drawn, short of three points or
    // past the cap, so nothing in the part changes as it is drawn (TJ,
    // 2026-12-16; record 0451, which ended 0160's grey).
    it('keeps the kinds live while an area is drawn', () => {
      const ticked = { destinationTypes: ['peak', 'crag'] as DiscoveryType[], includeUnnamedPeaks: true }
      const { rerender } = render(<DestinationsSection {...props({ drawing: true, drawPointCount: 2, ...ticked })} />)
      expect(typeBoxes().some((b) => b.disabled)).toBe(false)
      expect(typeBoxes().map((b) => b.checked)).toEqual([true, true, false, false, true])
      rerender(<DestinationsSection {...props({ ...ONE_AREA, ...ticked, drawing: true, areaTooLarge: true })} />)
      expect(typeBoxes().some((b) => b.disabled)).toBe(false)
    })

    // Opening Area with no area and no kind ticks Peaks, so the line Peaks
    // brings is there before drawing starts rather than arriving with it.
    it('ticks Peaks as Area opens with no area and no kind', async () => {
      const setDestinationTypes = vi.fn()
      const { user, rerender } = render(<DestinationsSection {...props({ destinationTypes: [], setDestinationTypes })} />)
      await user.click(byArea())
      expect(setDestinationTypes).toHaveBeenCalledExactlyOnceWith(['peak'])
      await user.click(byArea())
      rerender(<DestinationsSection {...props({ ...ONE_AREA, destinationTypes: [], setDestinationTypes })} />)
      await user.click(byArea())
      expect(setDestinationTypes).toHaveBeenCalledOnce()
    })

    // Unnamed peaks widens a peak search, so it stands only while Peaks is
    // ticked (#687), on a line of its own under the kinds (TJ, 2026-12-16),
    // and hiding it keeps its value.
    it('shows Unnamed peaks only while Peaks is ticked, and keeps its tick', () => {
      const { rerender } = render(
        <DestinationsSection {...props({ ...ONE_AREA, destinationTypes: ['lake'], includeUnnamedPeaks: true })} />,
      )
      expect(screen.queryByRole('checkbox', { name: 'Unnamed peaks' })).toBeNull()
      rerender(<DestinationsSection {...props({ ...ONE_AREA, destinationTypes: ['lake', 'peak'], includeUnnamedPeaks: true })} />)
      const unnamed = screen.getByRole('checkbox', { name: 'Unnamed peaks' }) as HTMLInputElement
      expect(unnamed.checked).toBe(true)
      expect(unnamed.closest('label')!.parentElement!.className).toBe(DESTINATION_PART.sub.desk)
    })

    it('ticks Unnamed peaks and leaves the kind set alone', async () => {
      const setDestinationTypes = vi.fn()
      const setIncludeUnnamedPeaks = vi.fn()
      const { user } = render(
        <DestinationsSection {...props({ ...ONE_AREA, setDestinationTypes, setIncludeUnnamedPeaks })} />,
      )
      await user.click(screen.getByRole('checkbox', { name: 'Unnamed peaks' }))
      expect(setIncludeUnnamedPeaks).toHaveBeenCalledWith(true)
      expect(setDestinationTypes).not.toHaveBeenCalled()
    })
  })

  // A phone's tab (records 0428, 0449 and 0451): the desk's line, the two
  // buttons, the parts they open, what is added as the desk's chips at a
  // finger's size, then the ready-made lists in place, each ticked to add it.
  describe('on a phone', () => {
    const baker = place()
    const list = PRESET_LISTS[0]
    const added = { ...ONE_AREA, places: [baker], presetLists: { ids: [list.id], add: vi.fn(), remove: vi.fn() } }
    const phone = (over: Partial<Props> = {}) => <DestinationsSection {...props({ phone: true, ...over })} />

    it('stands the kinds over what is added, each thing a chip with its size and its ×, in the desk\'s box', async () => {
      const onEditArea = vi.fn()
      const onFramePlace = vi.fn()
      const onRemovePlace = vi.fn()
      const { user } = render(phone({ ...added, onEditArea, onFramePlace, onRemovePlace }))
      const heading = screen.getByRole('heading', { name: 'Added' })
      expect(parts()).toEqual(['Added', 'Area', 'Lists'])
      const chips = [...document.querySelectorAll(`[class="${DESTINATION_PHONE_CHIP.chip}"]`)]
      expect(chips.map((chip) => chip.textContent)).toEqual([`${list.name} ${list.peaks}`, 'Area 1 ~453 km²', 'Mount Baker'])
      expect(chips[0].parentElement!.className).toBe(DESTINATION_FIELD.chips)
      expect(screen.getByRole('button', { name: 'Remove Mount Baker' }).className).toContain(DESTINATION_PHONE_CHIP.remove)
      await user.click(screen.getByRole('button', { name: 'Area 1 ~453 km²' }))
      expect(onEditArea).toHaveBeenCalledExactlyOnceWith(0)
      await user.click(screen.getByRole('button', { name: 'Mount Baker' }))
      expect(onFramePlace).toHaveBeenCalledExactlyOnceWith(baker)
      await user.click(screen.getByRole('button', { name: 'Remove Mount Baker' }))
      expect(onRemovePlace).toHaveBeenCalledExactlyOnceWith(baker.lat, baker.lon)
      // Beside the heading, outside the box that scrolls.
      const clear = screen.getByRole('button', { name: 'Clear all' })
      expect(clear.parentElement).toBe(heading.parentElement)
    })

    // With nothing added, the desk's line and the desk's cue (TJ, 2026-12-15).
    it('says where a destination comes from while nothing is added, and glows the map from the box', async () => {
      const onPointAtMapPois = vi.fn()
      const onFocusSearch = vi.fn()
      const { user } = render(phone({ onPointAtMapPois, onFocusSearch }))
      const hint = screen.getByRole('button', { name: 'Add by list, area, coordinates, search, or select from the map.' })
      expect(hint.className).toBe(DESTINATION_PHONE_CHIP.empty)
      expect(follows(screen.getByRole('heading', { name: 'Added' }), hint)).toBe(true)
      await user.click(hint)
      expect(onFocusSearch).toHaveBeenCalledOnce()
      await user.hover(hint)
      expect(onPointAtMapPois).toHaveBeenLastCalledWith(true)
      await user.unhover(hint)
      expect(onPointAtMapPois).toHaveBeenLastCalledWith(false)
    })

    // As at a desk, the box stands once it is asked for or holds rows, at the
    // foot of what is added.
    it('opens the coordinates box from its button, at the foot of what is added', async () => {
      const setCustomCsv = vi.fn()
      const { user, rerender } = render(phone({ setCustomCsv }))
      expect(noBox()).toBe(true)
      await openBox(user)
      // Shown, with the keyboard left on the button, so a phone raises none.
      expect(document.activeElement).toBe(byCoordinates())
      rerender(phone({ ...added, setCustomCsv, customCsv: '1,2,Mine', parsedCount: 1 }))
      const heading = screen.getByRole('heading', { name: 'Added' })
      expect(follows(heading, coordinates())).toBe(true)
      expect(coordinates().closest(`[class="${DESTINATION_FIELD.frame}"]`)).toBeTruthy()
      expect(screen.getByText('1 destination parsed')).toBeTruthy()
    })

    it('draws the kinds as pills over real checkboxes, Unnamed peaks under them while Peaks is on', async () => {
      const setDestinationTypes = vi.fn()
      const { user, rerender } = render(phone({ ...added, setDestinationTypes }))
      const boxes = () => screen.getAllByRole('checkbox').filter((box) => box.closest('label')!.className === KIND_PILL.pill)
      expect(boxes().map((box) => box.closest('label')!.textContent)).toEqual(['Peaks', 'Crags', 'Lakes', 'Trailheads', 'Unnamed peaks'])
      const under = screen.getByRole('checkbox', { name: 'Unnamed peaks' }).closest('label')!.parentElement!
      expect(under.className).toBe(DESTINATION_PART.sub.phone)
      expect(under.previousElementSibling!.className).toBe(KIND_PILL.row)
      await user.click(screen.getByRole('checkbox', { name: 'Lakes' }))
      expect(setDestinationTypes).toHaveBeenLastCalledWith(['peak', 'lake'])
      rerender(phone({ ...added, destinationTypes: ['lake'] }))
      expect(screen.queryByRole('checkbox', { name: 'Unnamed peaks' })).toBeNull()
    })

    // The sheet is shut while an area is drawn, and the draw bar on the map
    // holds its name, Done and Cancel, so the part holds the press that starts
    // and the kinds (record 0451).
    it("holds Draw alone in Area's part, with no readout", async () => {
      const onStartArea = vi.fn()
      const { user, rerender } = render(phone({ onStartArea }))
      await user.click(byArea())
      await user.click(byDraw())
      expect(onStartArea).toHaveBeenCalledOnce()
      for (const name of ['Done', 'Cancel']) expect(screen.queryByRole('button', { name })).toBeNull()
      expect(screen.queryByRole('textbox', { name: 'Area name' })).toBeNull()
      rerender(phone({ drawing: true, drawPointCount: 3, draftAreaKm2: 779 }))
      expect(screen.queryByText(/points placed/)).toBeNull()
    })

    // The lists stand in the tab, so there is no List button to open them: a
    // tick adds one and an untick takes it away.
    it('stands Area and Coordinates over the lists, each list ticked to add it', async () => {
      const [add, remove] = [vi.fn(), vi.fn()]
      const { user, rerender } = render(phone({ presetLists: { ids: [], add, remove } }))
      expect(screen.queryByRole('button', { name: /^Search by list/ })).toBeNull()
      expect([byArea().textContent, byCoordinates().textContent]).toEqual(['Area', 'Coordinates'])
      expect(byArea().parentElement!.className).toBe(DESTINATION_ADD.pair)
      const lists = screen.getByRole('group', { name: 'Search by list' })
      // Last, since they run as long as the reader opens them.
      expect(parts()).toEqual(['Added', 'Lists'])
      expect(follows(byArea(), lists)).toBe(true)
      await openRegion(user, list.region)
      const tick = () => within(lists).getByRole<HTMLInputElement>('checkbox', { name: `${list.name} ${peaks(list.peaks)}` })
      expect(tick().checked).toBe(false)
      await user.click(tick())
      expect(add).toHaveBeenCalledExactlyOnceWith(list.id)
      rerender(phone({ presetLists: { ids: [list.id], add, remove } }))
      expect(tick().checked).toBe(true)
      await user.click(tick())
      expect(remove).toHaveBeenCalledExactlyOnceWith(list.id)
    })
  })

  describe('the coordinates box', () => {
    afterEach(() => vi.restoreAllMocks())

    // As Area shows its part without drawing, Coordinates shows the box and
    // leaves the keyboard on the button (record 0451).
    it('opens an empty box on Coordinates and leaves the keyboard where it was', async () => {
      const setCustomCsv = vi.fn()
      const { user } = render(<DestinationsSection {...props({ setCustomCsv })} />)
      expect(noBox()).toBe(true)
      await openBox(user)
      expect(coordinates()).toBeTruthy()
      expect(document.activeElement).toBe(byCoordinates())
      expect(setCustomCsv).not.toHaveBeenCalled()
      expect(screen.queryByText(/parsed/)).toBeNull()
    })

    // A share link restores the reader's own rows, which stand in the box.
    it('stands open over rows of the reader\'s own', () => {
      render(<DestinationsSection {...props({ customCsv: '1,2,Mine', parsedCount: 1 })} />)
      expect(coordinates()).toBeTruthy()
    })

    it('frames a pasted list on the map', async () => {
      const onCsvPasted = vi.fn()
      const setCustomCsv = vi.fn()
      const { user } = render(<DestinationsSection {...props({ onCsvPasted, setCustomCsv })} />)
      await openBox(user)
      await user.click(coordinates())
      await user.paste('46.8529,-121.7604,Mount Rainier')
      expect(setCustomCsv).toHaveBeenLastCalledWith('46.8529,-121.7604,Mount Rainier')
      expect(onCsvPasted).toHaveBeenCalledOnce()
      expect(onCsvPasted.mock.calls[0][0]).toHaveLength(1)
    })

    it('never moves the camera for typing', async () => {
      const onCsvPasted = vi.fn()
      const setCustomCsv = vi.fn()
      const { user } = render(<DestinationsSection {...props({ onCsvPasted, setCustomCsv })} />)
      await openBox(user)
      fireEvent.keyDown(coordinates())
      fireEvent.change(coordinates(), { target: { value: '46.8529,-121.7604' } })
      expect(setCustomCsv).toHaveBeenCalledWith('46.8529,-121.7604')
      expect(onCsvPasted).not.toHaveBeenCalled()
    })

    it('counts what the box parses to once it holds text', () => {
      const { rerender } = render(<DestinationsSection {...props({ customCsv: '1,2\n3,4', parsedCount: 2 })} />)
      expect(screen.getByText('2 destinations parsed')).toBeTruthy()
      rerender(<DestinationsSection {...props({ customCsv: '1,2', parsedCount: 1 })} />)
      expect(screen.getByText('1 destination parsed')).toBeTruthy()
    })

    // The gutter flags the lines the parse drops and is hidden from a
    // screen reader, so the caption says how many in words (record 0265).
    it('adds the lines it could not read to the count', () => {
      const { rerender } = render(
        <DestinationsSection {...props({ customCsv: '1,2\nMount Baker\n3,4', parsedCount: 2 })} />,
      )
      expect(screen.getByText('2 destinations parsed, 1 line not read')).toBeTruthy()
      rerender(<DestinationsSection {...props({ customCsv: '1,2\nnope\n95,0', parsedCount: 1 })} />)
      expect(screen.getByText('1 destination parsed, 2 lines not read')).toBeTruthy()
      rerender(<DestinationsSection {...props({ customCsv: '# mine\n1,2\n\n3,4', parsedCount: 2 })} />)
      expect(screen.queryByText(/not read/)).toBeNull()
    })

    it('stands a row over its two rows of format and example', async () => {
      const { user } = render(<DestinationsSection {...props()} />)
      await openBox(user)
      expect(coordinates().getAttribute('rows')).toBe('3')
      expect(coordinates().getAttribute('placeholder')).toBe(
        '# Lat,Lon or Lat,Lon,Name\n46.8529,-121.7604,Mount Rainier',
      )
    })

    // Coordinates closes the box with its rows kept, and their chip's × is
    // what empties it (TJ, 2026-12-16).
    it('closes the box from Coordinates with the rows kept, and empties it from the chip', async () => {
      const setCustomCsv = vi.fn()
      const { user } = render(<DestinationsSection {...props({ customCsv: '1,2', parsedCount: 1, setCustomCsv })} />)
      await user.click(byCoordinates())
      expect(noBox()).toBe(true)
      expect(setCustomCsv).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'Remove 1, 2' }))
      expect(setCustomCsv).toHaveBeenCalledExactlyOnceWith('')
    })
  })
})
