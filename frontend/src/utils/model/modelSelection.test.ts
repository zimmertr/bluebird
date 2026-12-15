import { describe, expect, it } from 'vitest'
import {
  canRemove,
  chipFocusAfterRemoval,
  chipRemovable,
  comparedExtra,
  comparedInPlay,
  rankWith,
  selectedIds,
  toggleSelected,
} from './modelSelection'

// The published order, which is `MODEL_INFO`'s declaration order: an editorial
// ranking for mountain terrain rather than a sort, so the tests below read the
// chips against THIS list rather than against the alphabet.
const MODELS = [
  { id: 'gfs_seamless' },
  { id: 'ecmwf_ifs025' },
  { id: 'icon_seamless' },
  { id: 'gfs_hrrr' },
]

describe('the chips', () => {
  // The ranking model leads, then the compared run in the published order
  // whatever the tick order. The picker draws those two parts under headings
  // of their own, so this is the reading order as well as the tab order.
  it('leads with the ranking model, then the published order', () => {
    expect(selectedIds(MODELS, 'gfs_hrrr', ['ecmwf_ifs025', 'gfs_seamless'])).toEqual([
      'gfs_hrrr',
      'gfs_seamless',
      'ecmwf_ifs025',
    ])
  })

  it('shows the ranking model as a chip of its own', () => {
    expect(selectedIds(MODELS, 'gfs_seamless', [])).toEqual(['gfs_seamless'])
  })

  // A link can name a model this deployment does not publish. Dropping it would
  // edit the reader's link on their behalf; it keeps its place at the end.
  it('keeps an unpublished id rather than dropping it', () => {
    expect(selectedIds(MODELS, 'gfs_seamless', ['meteofrance_x', 'gfs_hrrr'])).toEqual([
      'gfs_seamless',
      'gfs_hrrr',
      'meteofrance_x',
    ])
  })

  it('never draws one model twice', () => {
    expect(selectedIds(MODELS, 'gfs_seamless', ['gfs_seamless', 'gfs_hrrr'])).toEqual([
      'gfs_seamless',
      'gfs_hrrr',
    ])
  })
})

describe('ticking a row', () => {
  it('adds a model in the published order rather than at the end', () => {
    const next = toggleSelected(MODELS, 'gfs_hrrr', ['icon_seamless'], 'gfs_seamless')
    expect(next.ranking).toBe('gfs_hrrr')
    expect(next.compared).toEqual(['gfs_seamless', 'icon_seamless'])
  })

  it('unticks a compared model and leaves the ranking alone', () => {
    const next = toggleSelected(MODELS, 'gfs_hrrr', ['gfs_seamless'], 'gfs_seamless')
    expect(next).toEqual({ ranking: 'gfs_hrrr', compared: [] })
  })

  // The one case that moves the highlight. The ranking model leads the chips,
  // so the neighbour on the right is the first COMPARED model in the published
  // order: the chip the reader's eye is already on, and the next model the list
  // itself would have offered.
  it('passes the ranking to the first compared chip when the ranking model goes', () => {
    const next = toggleSelected(
      MODELS,
      'ecmwf_ifs025',
      ['gfs_seamless', 'gfs_hrrr'],
      'ecmwf_ifs025',
    )
    expect(next.ranking).toBe('gfs_seamless')
    expect(next.compared).toEqual(['gfs_hrrr'])
  })

  it('wraps to the first chip when the last one was ranking', () => {
    const next = toggleSelected(MODELS, 'gfs_hrrr', ['gfs_seamless'], 'gfs_hrrr')
    expect(next).toEqual({ ranking: 'gfs_seamless', compared: [] })
  })

  // A report has to come from some model, so the set can never empty. The
  // picker also disables the box, and this is what makes the rule true rather
  // than merely undrawn.
  it('refuses to unselect the only model', () => {
    const next = toggleSelected(MODELS, 'gfs_seamless', [], 'gfs_seamless')
    expect(next).toEqual({ ranking: 'gfs_seamless', compared: [] })
  })

  it('says when nothing can be given up', () => {
    expect(canRemove('gfs_seamless', [])).toBe(false)
    expect(canRemove('gfs_seamless', ['gfs_hrrr'])).toBe(true)
    // A compared list that echoes the ranking model is still one model.
    expect(canRemove('gfs_seamless', ['gfs_seamless'])).toBe(false)
  })
})

describe('a chip’s remove slot', () => {
  // The slot is drawn on every chip so the row never resizes; this is what
  // says which of them is a control rather than a held width.
  it('acts on a compared chip', () => {
    expect(chipRemovable('gfs_seamless', ['gfs_hrrr'], 'gfs_hrrr')).toBe(true)
  })

  // The highlight has to land somewhere, so the model in force leaves by its
  // row rather than by a button that decides where the ranking goes silently.
  it('never acts on the chip that ranks', () => {
    expect(chipRemovable('gfs_seamless', ['gfs_hrrr'], 'gfs_seamless')).toBe(false)
  })

  it('never acts on the only chip', () => {
    expect(chipRemovable('gfs_seamless', [], 'gfs_seamless')).toBe(false)
  })
})

describe('tapping a chip', () => {
  it('moves the highlight and keeps the old ranking model selected', () => {
    const next = rankWith(MODELS, 'gfs_seamless', ['gfs_hrrr'], 'gfs_hrrr')
    expect(next.ranking).toBe('gfs_hrrr')
    expect(next.compared).toEqual(['gfs_seamless'])
  })

  it('keeps the chips in the published order after the swap', () => {
    const next = rankWith(
      MODELS,
      'gfs_seamless',
      ['ecmwf_ifs025', 'gfs_hrrr'],
      'gfs_hrrr',
    )
    expect(selectedIds(MODELS, next.ranking, next.compared)).toEqual([
      'gfs_hrrr',
      'gfs_seamless',
      'ecmwf_ifs025',
    ])
  })

  it('changes nothing when the chip already ranks', () => {
    const next = rankWith(MODELS, 'gfs_seamless', ['gfs_hrrr'], 'gfs_seamless')
    expect(next).toEqual({ ranking: 'gfs_seamless', compared: ['gfs_hrrr'] })
  })

  // The invariant every caller leans on: `compared` is the EXTRA lines, so the
  // ranking model is never in it whichever gesture got the app here.
  it('never leaves the ranking model in the compared list', () => {
    for (const id of MODELS.map((m) => m.id)) {
      const next = rankWith(MODELS, 'gfs_seamless', ['gfs_hrrr', 'ecmwf_ifs025'], id)
      expect(next.compared).not.toContain(next.ranking)
    }
  })
})

describe('the keyboard after a removal', () => {
  it('lands on the chip that slid into the gap', () => {
    expect(chipFocusAfterRemoval(1, 3)).toBe(1)
  })

  it('lands on the last chip when the tail went', () => {
    expect(chipFocusAfterRemoval(3, 3)).toBe(2)
  })

  it('asks for nothing impossible when the row empties', () => {
    expect(chipFocusAfterRemoval(2, 0)).toBe(0)
  })
})

// #803, W3: the archive answers one reanalysis whatever model is named, so
// nothing is compared there; the selection itself is left as it was.
// The `+N` the picker's field and the controls summary both say (TJ,
// 2026-12-11): the compared models beside the ranking one, none over the archive.
describe('comparedExtra', () => {
  it('counts the compared models but the ranking one, and none over an archive window', () => {
    expect(comparedExtra('gfs_seamless', ['gfs_seamless', 'ecmwf_ifs025', 'icon_seamless'], 'forecast')).toBe(2)
    expect(comparedExtra('gfs_seamless', ['ecmwf_ifs025'], null)).toBe(1)
    expect(comparedExtra('gfs_seamless', ['ecmwf_ifs025'], 'archive')).toBe(0)
    expect(comparedExtra('gfs_seamless', [], null)).toBe(0)
  })
})

describe('comparedInPlay', () => {
  it('puts no compared model in play on an archive window', () => {
    expect(comparedInPlay(['ecmwf_ifs025'], 'archive')).toEqual([])
  })

  it('keeps the selection on every other window', () => {
    const compared = ['ecmwf_ifs025']
    expect(comparedInPlay(compared, 'forecast')).toBe(compared)
    expect(comparedInPlay(compared, 'spanning')).toBe(compared)
    expect(comparedInPlay(compared, null)).toBe(compared)
  })
})
