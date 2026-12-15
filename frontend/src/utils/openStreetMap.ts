/**
 * OpenStreetMap's credit in its guideline's own words, linked to its copyright
 * page: the map's credits carry it (`basemapCredit.ts`) and so does the
 * welcome message (`WelcomeModal`, record 0432). In a module of its own so the
 * page does not load the map's style to say it.
 */
export const OPENSTREETMAP = {
  href: 'https://www.openstreetmap.org/copyright',
  credit: '© OpenStreetMap contributors',
} as const
