/**
 * The best stretch a score was made from, in words (record 0366): the day and
 * its hours, `Sat, Dec 12, 8 AM to 4 PM`, in the reader's own zone and
 * locale, as every time on a card is. The end is the instant after the
 * stretch's last hour, so an 8-hour stretch from 8 AM reads to 4 PM.
 */
export function bestWindowLabel(startMs: number, endMs: number): string {
  const start = new Date(startMs)
  const day = start.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
  const hour = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric' })
  return `${day}, ${hour(start)} to ${hour(new Date(endMs))}`
}
