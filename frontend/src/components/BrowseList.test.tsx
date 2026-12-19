import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import BrowseList, { type BrowseGroup, type BrowseItem } from './BrowseList'
import { render } from '../testSupport/render'
import { BROWSE_IN_PLACE, MENU_BROWSE } from '../styles'

// The ready-made lists a reader searches and browses (#848, record 0281),
// under their regions: in the menu a desk's List button opens, where a press
// picks a row, and on the page a phone's List button opens, where it ticks one
// (record 0451).
describe('BrowseList', () => {
  const GROUPS: readonly BrowseGroup[] = [
    { name: 'Washington', words: [] },
    { name: 'Northern Rockies', words: ['Idaho', 'Montana', 'Wyoming'] },
    // A group with no row is never shown.
    { name: 'Alaska', words: [] },
  ]
  const ITEMS: readonly BrowseItem[] = [
    { id: 'wa-bulger-list', name: 'The Bulger List', description: 'The Bulger hundred.', group: 'Washington', count: 100 },
    { id: 'wa-top-100', name: 'Washington Top 100', description: 'The hundred highest.', group: 'Washington', count: 100 },
    { id: 'wy-13ers', name: 'Wyoming 13ers', description: 'Every Wyoming 13er.', group: 'Northern Rockies', count: 35 },
    { id: 'id-one', name: 'Lone Peak List', description: 'One peak.', group: 'Northern Rockies', count: 1 },
  ]

  // Ticked at both widths (record 0458): a desk's menu, unframed.
  const NO_TICKS = { ids: [], onChange: () => {} }
  function Browse({ onTick = () => {}, stars = [] }: { onTick?: (ids: string[], on: boolean) => void; stars?: readonly string[] }) {
    const [starred, setStarred] = useState<readonly string[]>(stars)
    return (
      <BrowseList
        label="Search by list"
        items={ITEMS}
        groups={GROUPS}
        ticked={{ ids: [], onChange: onTick }}
        starred={starred}
        onToggleStar={(id) => setStarred((held) => (held.includes(id) ? held.filter((x) => x !== id) : [...held, id]))}
      />
    )
  }

  const search = () => screen.getByRole('textbox', { name: 'Search lists' })
  const region = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name} \\d+ lists?$`) })
  const pick = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name: new RegExp(`^${name} \\d+ peaks?$`) })
  const noPick = (name: string) => screen.queryByRole('checkbox', { name: new RegExp(`^${name} \\d+ peaks?$`) }) === null
  const words = (name: string) => pick(name).closest('label')!.textContent
  const star = (name: string) => screen.getByRole('button', { name: `Star ${name}` })

  it('shows every group that holds a row, each shut and counted', () => {
    render(<Browse />)
    expect(search().getAttribute('placeholder')).toBe('Search lists')
    // The magnifier and the field in one frame at a desk too (record 0458).
    expect(search().parentElement!.className).toBe(MENU_BROWSE.field)
    expect(region('Washington').getAttribute('aria-expanded')).toBe('false')
    expect(region('Washington').textContent).toBe('Washington 2 lists')
    expect(region('Northern Rockies').textContent).toBe('Northern Rockies 2 lists')
    expect(screen.queryByRole('button', { name: /^Alaska/ })).toBeNull()
    expect(noPick('The Bulger List')).toBe(true)
    // No Starred group until something is starred.
    expect(screen.queryByText('Starred')).toBeNull()
  })

  it('opens each group in place, each row ending in its count', async () => {
    const { user } = render(<Browse />)
    await user.click(region('Washington'))
    expect(region('Washington').getAttribute('aria-expanded')).toBe('true')
    const rows = screen.getByRole('group', { name: 'Washington' })
    expect(region('Washington').getAttribute('aria-controls')).toBe(rows.id)
    expect(rows.className).toBe(MENU_BROWSE.nest)
    expect(words('The Bulger List')).toBe('The Bulger List 100 peaks')
    // A second group opens beside the first rather than shutting it.
    await user.click(region('Northern Rockies'))
    expect(region('Washington').getAttribute('aria-expanded')).toBe('true')
    expect(pick('The Bulger List')).toBeTruthy()
    await user.click(region('Washington'))
    expect(region('Washington').getAttribute('aria-expanded')).toBe('false')
    expect(noPick('The Bulger List')).toBe(true)
    // One peak is a peak.
    expect(words('Lone Peak List')).toBe('Lone Peak List 1 peak')
    await user.click(region('Northern Rockies'))
    expect(noPick('Wyoming 13ers')).toBe(true)
  })

  it('hands over the row ticked', async () => {
    const onTick = vi.fn()
    const { user } = render(<Browse onTick={onTick} />)
    await user.click(region('Northern Rockies'))
    await user.click(pick('Wyoming 13ers'))
    expect(onTick).toHaveBeenCalledExactlyOnceWith(['wy-13ers'], true)
  })

  it("keeps a starred row under Starred, and opens a row's description under it", async () => {
    const { user } = render(<Browse />)
    await user.click(region('Washington'))
    await user.click(star('The Bulger List'))
    // Under Starred and still in its own group, starred in both.
    const stars = screen.getAllByRole('button', { name: 'Star The Bulger List' })
    expect(stars.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'true'])
    expect(within(screen.getByRole('group', { name: 'Starred' })).getByText('The Bulger List')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'About Washington Top 100' }))
    expect(screen.getByText('The hundred highest.')).toBeTruthy()
  })

  // A lone heading over rows a reader would have to open every time.
  it('opens the only group there is', () => {
    render(
      <BrowseList
        label="Search by list"
        items={ITEMS.filter((item) => item.group === 'Washington')}
        groups={GROUPS}
        ticked={NO_TICKS}
        starred={[]}
        onToggleStar={() => {}}
      />,
    )
    expect(region('Washington').getAttribute('aria-expanded')).toBe('true')
    expect(pick('The Bulger List')).toBeTruthy()
  })

  it('searches names, headings and a group\'s other words, and shows each match with its description', async () => {
    const { user } = render(<Browse stars={['wa-bulger-list']} />)
    await user.type(search(), 'top')
    // The matches stand in for Starred and the groups.
    expect(screen.queryByRole('group', { name: 'Starred' })).toBeNull()
    expect(screen.queryByRole('button', { name: /\d+ lists?$/ })).toBeNull()
    const found = screen.getByRole('group', { name: 'Washington' })
    // A band, whose count stays out of the group's name.
    expect(within(found).getByText('Washington').parentElement!.className).toBe(MENU_BROWSE.band)
    expect(within(found).getByText('Washington').parentElement!.textContent).toBe('Washington 1 list')
    expect(pick('Washington Top 100')).toBeTruthy()
    expect(noPick('The Bulger List')).toBe(true)
    expect(screen.getByText('The hundred highest.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'About Washington Top 100' })).toBeNull()
    // A heading finds its rows, and so does a state the heading does not name.
    await user.clear(search())
    await user.type(search(), 'washington')
    expect(pick('The Bulger List')).toBeTruthy()
    expect(pick('Washington Top 100')).toBeTruthy()
    await user.clear(search())
    await user.type(search(), 'montana')
    expect(pick('Wyoming 13ers')).toBeTruthy()
    expect(pick('Lone Peak List')).toBeTruthy()
    expect(noPick('The Bulger List')).toBe(true)
    // Every word, in any order and any case.
    await user.clear(search())
    await user.type(search(), '13ERS wyo')
    expect(pick('Wyoming 13ers')).toBeTruthy()
    expect(noPick('Lone Peak List')).toBe(true)
  })

  it('says so when a search finds nothing, and comes back when the box is emptied', async () => {
    const { user } = render(<Browse />)
    await user.type(search(), 'everest')
    expect(screen.getByRole('status').textContent).toBe('Nothing found.')
    await user.clear(search())
    expect(screen.queryByRole('status')).toBeNull()
    expect(region('Washington')).toBeTruthy()
  })

  it('walks the rows a press picks or opens with the arrow keys, from the search box and back', async () => {
    const { user } = render(<Browse />)
    await user.click(region('Washington'))
    search().focus()
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(region('Washington'))
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(pick('The Bulger List'))
    await user.keyboard('{End}')
    const items = document.querySelectorAll('[data-browse-item]')
    expect(document.activeElement).toBe(items[items.length - 1])
    await user.keyboard('{Home}')
    expect(document.activeElement).toBe(region('Washington'))
    await user.keyboard('{ArrowUp}')
    expect(document.activeElement).toBe(search())
    // A star is reached by Tab, never by the arrows, and the arrows leave it be.
    star('The Bulger List').focus()
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(star('The Bulger List'))
  })

  // Groups inside groups (#892): a continent opens to its countries and a
  // country to its regions, and a row can sit under a heading at any depth.
  describe('with groups inside groups', () => {
    const TREE: readonly BrowseGroup[] = [
      { name: 'North America', words: [] },
      { name: 'United States', words: [], parent: 'North America' },
      { name: 'Washington', words: [], parent: 'United States' },
      { name: 'Canada', words: ['Alberta'], parent: 'North America' },
      { name: 'Europe', words: [] },
      { name: 'Scotland', words: [], parent: 'Europe' },
      // No row under it at any depth, so neither heading is shown.
      { name: 'Asia', words: [] },
      { name: 'Japan', words: [], parent: 'Asia' },
    ]
    const ROWS: readonly BrowseItem[] = [
      { id: 'wa-bulger-list', name: 'The Bulger List', description: 'The Bulger hundred.', group: 'Washington', count: 100 },
      { id: 'canada-rockies', name: 'Canadian Rockies', description: 'The Rockies.', group: 'Canada', count: 54 },
      { id: 'north-america-high-points', name: 'Country High Points', description: 'One a country.', group: 'North America', count: 44 },
      { id: 'scotland-munros', name: 'Munros', description: 'Scotland.', group: 'Scotland', count: 282 },
    ]

    const Tree = () => (
      <BrowseList label="Search by list" items={ROWS} groups={TREE} ticked={NO_TICKS} starred={[]} onToggleStar={() => {}} />
    )
    const shut = (name: string) => screen.queryByRole('button', { name: new RegExp(`^${name} \\d+ lists?$`) }) === null
    const isOpen = (name: string) => region(name).getAttribute('aria-expanded')

    it('counts every row under a heading, and shows no heading with none', () => {
      render(<Tree />)
      expect(region('North America').textContent).toBe('North America 3 lists')
      expect(region('Europe').textContent).toBe('Europe 1 list')
      expect(shut('Asia')).toBe(true)
      // A group inside another waits for its parent to open.
      expect(shut('United States')).toBe(true)
      expect(noPick('Country High Points')).toBe(true)
    })

    it("opens any number of groups at once, a heading's groups before its own rows", async () => {
      const { user } = render(<Tree />)
      await user.click(region('North America'))
      const inside = screen.getByRole('group', { name: 'North America' })
      expect(inside.className).toBe(MENU_BROWSE.nest)
      // A row's press is its checkbox, whose words are its label's.
      expect([...inside.querySelectorAll('[data-browse-item]')].map((each) => each.closest('label')?.textContent ?? each.textContent)).toEqual([
        'United States 1 list',
        'Canada 1 list',
        'Country High Points 44 peaks',
      ])
      await user.click(region('United States'))
      await user.click(region('Washington'))
      expect(pick('The Bulger List')).toBeTruthy()
      expect(isOpen('North America')).toBe('true')
      expect(isOpen('United States')).toBe('true')
      // Each level is set in from the one above it.
      expect(screen.getByRole('group', { name: 'Washington' }).parentElement!.parentElement).toBe(
        screen.getByRole('group', { name: 'United States' }),
      )
      // A sibling opens beside the path, and another continent beside both.
      await user.click(region('Canada'))
      expect(isOpen('United States')).toBe('true')
      expect(pick('The Bulger List')).toBeTruthy()
      expect(pick('Canadian Rockies')).toBeTruthy()
      await user.click(region('Europe'))
      expect(isOpen('North America')).toBe('true')
      expect(isOpen('Europe')).toBe('true')
      // Shutting a group shuts it alone and leaves its parent open.
      await user.click(region('Canada'))
      expect(isOpen('Canada')).toBe('false')
      expect(isOpen('North America')).toBe('true')
      expect(pick('The Bulger List')).toBeTruthy()
      // Shutting a parent shuts every group inside it, so it opens again one
      // level deep.
      await user.click(region('North America'))
      expect(shut('United States')).toBe(true)
      expect(isOpen('Europe')).toBe('true')
      await user.click(region('North America'))
      expect(isOpen('United States')).toBe('false')
      expect(noPick('The Bulger List')).toBe(true)
    })

    // The weight steps down with the depth, and a country with no regions reads
    // as one that has them (#1069, record 0472).
    it('draws a continent as a band, a country semibold and a state plain, with a line to the last two counts', async () => {
      const { user } = render(<Tree />)
      await user.click(region('North America'))
      await user.click(region('United States'))
      expect(region('North America').className).toBe(`${MENU_BROWSE.band} ${MENU_BROWSE.bandPress}`)
      expect(within(region('North America')).getByText('North America').className).toContain(MENU_BROWSE.bandName)
      expect(region('United States').className).toBe(MENU_BROWSE.country)
      expect(region('Canada').className).toBe(MENU_BROWSE.country)
      expect(region('Washington').className).toBe(MENU_BROWSE.state)
      const line = (name: string) => [...region(name).children].filter((each) => each.className === MENU_BROWSE.line).length
      expect(['North America', 'Canada', 'United States', 'Washington'].map(line)).toEqual([0, 1, 1, 1])
    })

    // A band shut while it is stuck to the top goes back to its own place.
    it('keeps a pressed heading in view', async () => {
      const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
      const { user } = render(<Tree />)
      expect(scrolled).not.toHaveBeenCalled()
      await user.click(region('North America'))
      await user.click(region('North America'))
      expect(scrolled).toHaveBeenCalledTimes(2)
      expect(scrolled).toHaveBeenLastCalledWith({ block: 'nearest' })
      expect(scrolled.mock.contexts[1]).toBe(region('North America'))
      scrolled.mockRestore()
    })

    it('finds a row by the name and the other words of any group above it', async () => {
      const { user } = render(<Tree />)
      await user.type(search(), 'europe')
      expect(within(screen.getByRole('group', { name: 'Scotland' })).getByText('Scotland').parentElement!.className).toBe(
        MENU_BROWSE.band,
      )
      expect(pick('Munros')).toBeTruthy()
      expect(noPick('The Bulger List')).toBe(true)
      await user.clear(search())
      await user.type(search(), 'north america')
      expect(pick('The Bulger List')).toBeTruthy()
      expect(pick('Canadian Rockies')).toBeTruthy()
      expect(pick('Country High Points')).toBeTruthy()
      expect(noPick('Munros')).toBe(true)
      await user.clear(search())
      await user.type(search(), 'alberta')
      expect(pick('Canadian Rockies')).toBeTruthy()
      expect(noPick('Country High Points')).toBe(true)
    })
  })

  // A phone's Lists page (record 0451): the same rows in a field's frame,
  // since no card frames them there.
  describe('in place', () => {
    function Ticked({ onChange = () => {} }: { onChange?: (ids: string[], on: boolean) => void }) {
      const [ids, setIds] = useState<readonly string[]>([])
      return (
        <div>
          <BrowseList
            label="Search by list"
            items={ITEMS}
            groups={GROUPS}
            starred={[]}
            onToggleStar={() => {}}
            framed
            ticked={{
              ids,
              onChange: (reached, on) => {
                onChange(reached, on)
                setIds((held) => (on ? [...held, ...reached.filter((id) => !held.includes(id))] : held.filter((id) => !reached.includes(id))))
              },
            }}
          />
        </div>
      )
    }
    const tick = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name: new RegExp(`^${name} \\d+ peaks?$`) })

    it('ticks and unticks a list where it stands', async () => {
      const { user } = render(<Ticked />)
      await user.click(region('Washington'))
      await user.click(tick('The Bulger List'))
      expect(tick('The Bulger List').checked).toBe(true)
      expect(tick('Washington Top 100').checked).toBe(false)
      await user.click(tick('The Bulger List'))
      expect(tick('The Bulger List').checked).toBe(false)
    })

    // Every checkbox group in the app takes a Shift range (record 0209).
    it('reaches every list on screen between two presses with Shift', async () => {
      const onChange = vi.fn()
      const { user } = render(<Ticked onChange={onChange} />)
      await user.click(region('Washington'))
      await user.click(region('Northern Rockies'))
      await user.click(tick('The Bulger List'))
      await user.keyboard('{Shift>}')
      await user.click(tick('Wyoming 13ers'))
      await user.keyboard('{/Shift}')
      expect(onChange).toHaveBeenLastCalledWith(['wa-bulger-list', 'wa-top-100', 'wy-13ers'], true)
      expect(tick('Washington Top 100').checked).toBe(true)
      expect(tick('Lone Peak List').checked).toBe(false)
    })

    it('searches with the search box standing over the rows', async () => {
      const { user } = render(<Ticked />)
      expect(region('Washington').className).toBe(`${BROWSE_IN_PLACE.band} ${MENU_BROWSE.bandPress}`)
      expect(search().parentElement!.className).toBe(BROWSE_IN_PLACE.top)
      // Its type is what the frame's focus edge reads, and no checkbox has it.
      expect(search().getAttribute('type')).toBe('text')
      expect(search().parentElement!.parentElement!.className).toBe(BROWSE_IN_PLACE.box)
      await user.type(search(), 'montana')
      expect(tick('Wyoming 13ers')).toBeTruthy()
      expect(screen.queryByRole('checkbox', { name: /Bulger/ })).toBeNull()
    })
  })
})
