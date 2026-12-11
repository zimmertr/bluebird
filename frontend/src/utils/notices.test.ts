import { describe, expect, it } from 'vitest'
import {
  BLOCKER_SEVERITY,
  FooterMessage,
  GROUP_HEADING,
  GROUP_ORDER,
  SEVERITY_ORDER,
  blockerKey,
  blockerOf,
  eventKindOf,
  listPhrase,
  isDismissed,
  messageGroup,
  messageGroups,
  noticeKey,
  pruneDismissals,
  worstSeverity,
} from './notices'

describe('noticeKey', () => {
  it('identifies a notice by kind and message', () => {
    expect(noticeKey('error', 'Cannot reach Open-Meteo. Try again later.')).toBe(
      'error:Cannot reach Open-Meteo. Try again later.',
    )
  })

  // A refusal is a blocker since #803, so an error's key is the one event
  // key: it can never be read as a derived line's condition.
  it('never confuses an error with a blocker carrying the same text', () => {
    expect(noticeKey('error', 'refusal')).not.toBe(blockerKey('refusal'))
  })
})

describe('isDismissed', () => {
  it('hides the dismissed notice and only it', () => {
    const dismissed = ['cue:window-changed']
    expect(isDismissed('cue:window-changed', dismissed)).toBe(true)
    expect(isDismissed(noticeKey('error', 'network down'), dismissed)).toBe(false)
  })

  it('shows fresh content through a stale dismissal', () => {
    const dismissed = [noticeKey('error', 'message a')]
    expect(isDismissed(noticeKey('error', 'message b'), dismissed)).toBe(false)
  })
})

describe('pruneDismissals', () => {
  it('keeps a dismissal while its notice persists', () => {
    const key = noticeKey('error', 'a')
    expect(pruneDismissals([key], [key, null])).toEqual([key])
  })

  it('spends every dismissal when no notice is active', () => {
    // Analyze clears both notice states before it fetches, so this is the
    // next-Analyze re-arm: key → no keys → key.
    expect(pruneDismissals([noticeKey('error', 'a')], [null, null])).toEqual([])
  })

  it('prunes only the dismissal whose notice went away', () => {
    const errorKey = noticeKey('error', 'a')
    const cueKey = 'cue:model-changed'
    expect(pruneDismissals([errorKey, cueKey], [cueKey, null])).toEqual([cueKey])
  })

  it('returns the same reference when nothing was pruned', () => {
    const dismissed = [noticeKey('error', 'a')]
    expect(pruneDismissals(dismissed, [noticeKey('error', 'a')])).toBe(dismissed)
  })
})

describe('the dismissal lifecycle', () => {
  // The full loop the acceptance criteria name: dismiss, re-analyze, and the
  // identical failure must show again because the analyze-start clear spent
  // the dismissal on its way through.
  it('shows an identical message again after the next Analyze', () => {
    const key = noticeKey('error', 'Open-Meteo quota reached. Try again later.')
    let dismissed: readonly string[] = [key] // the click
    expect(isDismissed(key, dismissed)).toBe(true)

    dismissed = pruneDismissals(dismissed, [null, null]) // analyze start clears both states
    expect(isDismissed(key, dismissed)).toBe(false)
  })

  it('dismisses each notice individually when more than one is dismissable', () => {
    const errorKey = noticeKey('error', 'network down')
    const cueKey = 'cue:window-changed'
    let dismissed: readonly string[] = []

    dismissed = [...dismissed, cueKey] // dismiss one line
    expect(isDismissed(cueKey, dismissed)).toBe(true)
    expect(isDismissed(errorKey, dismissed)).toBe(false) // the other stays

    dismissed = pruneDismissals(dismissed, [errorKey, cueKey]) // both still active
    expect(isDismissed(cueKey, dismissed)).toBe(true)
  })
})

describe('derived warnings keyed by condition', () => {
  it('dismissing every shown message leaves a later, different condition visible', () => {
    // Each message dismisses under its own key; a new blocker later is not
    // among them and reopens its line alone.
    let dismissed: readonly string[] = ['blocker:destinations', 'cue:window-changed']
    dismissed = pruneDismissals(dismissed, [
      'blocker:destinations',
      'cue:window-changed',
      'blocker:area',
    ])
    expect(isDismissed('blocker:area', dismissed)).toBe(false)
    expect(isDismissed('blocker:destinations', dismissed)).toBe(true)
    expect(isDismissed('cue:window-changed', dismissed)).toBe(true)
  })
})

describe('blocker severities', () => {
  // Every blocker is an error (record 0210, the maintainer, 2026-10-21): it
  // holds the Analyze button up, and the badge on the button wears the worst
  // severity current, so a greyed button never sits under a blue badge.
  it('pins every blocker to the error kind', () => {
    expect(BLOCKER_SEVERITY).toEqual({
      area: 'error',
      window: 'error',
      dates: 'error',
      'compare-aqi': 'error',
      'compare-freeze': 'error',
      'compare-snow': 'error',
      destinations: 'error',
      polygon: 'error',
      types: 'error',
      refusal: 'error',
      'over-cap': 'error',
      spend: 'error',
      'archive-cloud': 'error',
      'archive-freeze': 'error',
      'aqi-horizon': 'error',
      'model-domain': 'error',
      'bound-order': 'error',
    })
  })
})

// The list's four groups (record 0377), by what a reader can do about each.
describe('messageGroups', () => {
  const msg = (key: string, severity: FooterMessage['severity']): FooterMessage => ({
    key,
    text: key,
    severity,
  })

  it('reads a group off each key and kind', () => {
    expect(messageGroup(msg('blocker:dates', 'error'))).toBe('block')
    expect(messageGroup(msg('cue:window-changed', 'pending'))).toBe('change')
    expect(messageGroup(msg(noticeKey('error', 'Run failed.'), 'error'))).toBe('fail')
    expect(messageGroup(msg('fire:unavailable', 'error'))).toBe('fail')
    expect(messageGroup(msg('map:style', 'error'))).toBe('fail')
    // A failing map layer is a warning that did not load.
    expect(messageGroup(msg('layer:closures', 'warn'))).toBe('fail')
    expect(messageGroup(msg('aqi:partial', 'warn'))).toBe('note')
    expect(messageGroup(msg('ring:types', 'info'))).toBe('note')
    expect(messageGroup(msg('window:spanning', 'info'))).toBe('note')
  })

  it('stands the groups in block, fail, change, note order, each under its heading', () => {
    expect(GROUP_ORDER).toEqual(['block', 'fail', 'change', 'note'])
    expect(GROUP_HEADING).toEqual({
      block: 'Before you analyze',
      fail: 'Did not load',
      change: 'Changed since the last analysis',
      note: 'Notes',
    })
    // Caller order is note-first here; the groups must not follow it.
    const groups = messageGroups([
      msg('window:spanning', 'info'),
      msg('cue:window-changed', 'pending'),
      msg('fire:unavailable', 'error'),
      msg('blocker:dates', 'error'),
    ])
    expect(groups.map((g) => g.group)).toEqual(['block', 'fail', 'change', 'note'])
  })

  it('drops a group with nothing to say, and returns none for no messages', () => {
    expect(messageGroups([msg('window:spanning', 'info')]).map((g) => g.group)).toEqual(['note'])
    expect(messageGroups([])).toEqual([])
  })

  it('keeps the caller order inside one group', () => {
    // The caller lists messages by what the reader can act on; grouping must
    // not re-sort them.
    const groups = messageGroups([msg('error:run', 'error'), msg('map:style', 'error'), msg('fire:unavailable', 'error')])
    expect(groups).toHaveLength(1)
    expect(groups[0].messages.map((m) => m.key)).toEqual(['error:run', 'map:style', 'fire:unavailable'])
  })

  // Which dismissals clear an event and which join the ledger (#736).
  it('tells an event notice from a derived line by its key', () => {
    expect(eventKindOf(noticeKey('error', 'Open-Meteo request failed. Try again later.'))).toBe('error')
    // A refusal is a blocker since #803: its key names no event, and no
    // dismissal reaches it.
    expect(eventKindOf(blockerKey('refusal'))).toBeNull()
    expect(eventKindOf('refusal:Too many.')).toBeNull()
    expect(eventKindOf('blocker:area')).toBeNull()
    expect(eventKindOf('cue:window-changed')).toBeNull()
    expect(eventKindOf('fire:unavailable')).toBeNull()
  })
})

// The count's mark (record 0377): the worst kind among the messages.
describe('worstSeverity', () => {
  const msg = (key: string, severity: FooterMessage['severity']): FooterMessage => ({ key, text: key, severity })

  it('runs error, warn, pending, info', () => {
    expect(SEVERITY_ORDER).toEqual(['error', 'warn', 'pending', 'info'])
  })

  it('names the worst severity present, or none', () => {
    expect(worstSeverity([])).toBeNull()
    expect(worstSeverity([msg('a', 'info')])).toBe('info')
    expect(worstSeverity([msg('a', 'info'), msg('b', 'warn')])).toBe('warn')
    expect(worstSeverity([msg('a', 'warn'), msg('b', 'error'), msg('c', 'info')])).toBe('error')
    // A change outranks a note: it is what makes a run worth having.
    expect(worstSeverity([msg('a', 'info'), msg('b', 'pending')])).toBe('pending')
  })
})

// A blocker's key, and the blocker read back off a key: what tells a line
// that stands under a field from one that lives in the list alone.
describe('blocker keys', () => {
  it('spells a blocker key and reads it back', () => {
    expect(blockerKey('area')).toBe('blocker:area')
    expect(blockerOf('blocker:area')).toBe('area')
    expect(blockerOf(blockerKey('compare-aqi'))).toBe('compare-aqi')
    for (const blocker of Object.keys(BLOCKER_SEVERITY) as (keyof typeof BLOCKER_SEVERITY)[]) {
      expect(blockerOf(blockerKey(blocker))).toBe(blocker)
    }
  })

  it('reads no blocker off any other key', () => {
    expect(blockerOf('cue:window-changed')).toBeNull()
    expect(blockerOf('ring:types')).toBeNull()
    expect(blockerOf('blocker:')).toBeNull()
    expect(blockerOf('blocker:nothing')).toBeNull()
  })
})

describe('listPhrase', () => {
  it('says one name plainly', () => {
    expect(listPhrase(['ECMWF IFS'])).toBe('ECMWF IFS')
  })

  it('joins two with "and" and no comma', () => {
    expect(listPhrase(['ECMWF IFS', 'JMA GSM'])).toBe('ECMWF IFS and JMA GSM')
  })

  it('commas three or more, with "and" before the last', () => {
    expect(listPhrase(['ECMWF IFS', 'JMA GSM', 'ECCC GEM'])).toBe(
      'ECMWF IFS, JMA GSM and ECCC GEM',
    )
  })

  // The caller only ever passes a non-empty list, but a joiner that returns
  // "undefined" into a sentence is the kind of defect a reader sees and a
  // type does not.
  it('yields nothing for an empty list', () => {
    expect(listPhrase([])).toBe('')
  })
})
