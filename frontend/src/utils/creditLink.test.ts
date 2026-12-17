import { describe, expect, it } from 'vitest'
import { creditLink } from './creditLink'
import { DATA_SOURCES } from './dataSources'
import { FIRMS_CREDIT } from './fireActivity'
import { HMS_CREDIT } from './smoke'
import { IEM_CREDIT } from './radar'
import { NIFC_CREDIT } from './wildfires'
import { NOHRSC_CREDIT } from './snowDepth'
import { USFS_CREDIT } from './closures'

const words = (credit: string) => credit.match(/^<a [^<>]*>([^<>]*)<\/a>$/)?.[1]

describe('creditLink', () => {
  // One link and nothing else, since `map.css` draws what stands between two
  // credits at no size, opening in a new tab.
  it('is one link to the provider, in a new tab', () => {
    expect(creditLink('https://example.test/', 'Example')).toBe(
      '<a href="https://example.test/" target="_blank" rel="noopener noreferrer">Example</a>',
    )
  })

  // Each overlay's credit names its provider as the sources list on the
  // Privacy and Terms pages does, with no © since none of them asks for one
  // (TJ, 2026-12-16; record 0453).
  it("names each overlay's provider as the sources list does, without a ©", () => {
    const names = DATA_SOURCES.map((source) => source.name)
    for (const credit of [NIFC_CREDIT, FIRMS_CREDIT, HMS_CREDIT, USFS_CREDIT, IEM_CREDIT, NOHRSC_CREDIT]) {
      expect(names).toContain(words(credit))
    }
  })
})
