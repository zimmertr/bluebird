// Runs before the app inside a lab frame: the score colours and badge ink the
// lab page asks for, made-up weather in place of Open-Meteo, and a press on
// Analyze and the view so the report is there. Local only.
import { SCORE_LAB, SCORE_SCALE } from '../utils/colors'

interface Ask { anchors: string[]; ink: 'best' | 'black' | 'white'; theme: 'dark' | 'light'; view: 'summary' | 'table' }
// `lab|<scenario>|<json>`, the name the lab page gives its frames.
const [tag, scenario = 'mixed', raw = '{}'] = window.name.split('|')
if (tag === 'lab') {
  const ask = JSON.parse(raw) as Ask
  const colours = SCORE_SCALE.colors as string[]
  ask.anchors.forEach((hex, i) => (colours[i] = hex))
  colours[5] = ask.anchors[4]
  SCORE_LAB.ink = ask.ink === 'best' ? null : ask.ink === 'black' ? '#000000' : '#ffffff'
  try {
    sessionStorage.clear()
    localStorage.clear()
    localStorage.setItem('bluebird_forecast_welcomed', '1')
    localStorage.setItem('bluebird_forecast_avalanche_agreed', JSON.stringify({ terms: 1, at: Date.now() - 1000 }))
  } catch { /* private mode */ }
  // Every frame shares this origin's storage, so each answers its own theme
  // rather than storing it, and sets the root before the app reads it.
  const get = Storage.prototype.getItem
  Storage.prototype.getItem = function (key: string) {
    return key === 'bluebird_forecast_theme' ? ask.theme : get.call(this, key)
  }
  if (ask.theme === 'light') document.documentElement.dataset.theme = 'light'
  else delete document.documentElement.dataset.theme

  // A day's weather: wind mph, temperature F, rain in/hr, humidity aloft, AQI.
  type Day = [number, number, number, number, number]
  const WEEKS: Record<string, Day[]> = {
    mixed: [[17, 14, 0.01, 40, 30], [34, 9, 0.12, 99, 35], [16, 11, 0, 60, 40], [7, 8, 0, 20, 42], [13, 10, 0, 99, 50], [38, 6, 0.2, 99, 30], [25, 9, 0.03, 99, 28]],
    good: [[5, 56, 0, 20, 25], [6, 58, 0, 20, 28], [7, 60, 0, 25, 30], [5, 61, 0, 20, 32], [6, 59, 0, 20, 30], [8, 57, 0, 25, 28], [7, 56, 0, 20, 26]],
    poor: [[36, 12, 0.14, 99, 40], [42, 8, 0.25, 99, 45], [34, 10, 0.12, 99, 42], [40, 6, 0.2, 99, 38], [38, 9, 0.18, 99, 40], [44, 5, 0.3, 99, 35], [35, 11, 0.16, 99, 38]],
    smoke: [[7, 72, 0, 20, 165], [8, 76, 0, 25, 180], [6, 78, 0, 20, 158], [9, 74, 0, 30, 140], [7, 70, 0, 25, 120], [12, 64, 0.01, 60, 90], [8, 66, 0, 30, 75]],
  }
  const week = WEEKS[scenario] ?? WEEKS.mixed
  const first = new Date(); first.setHours(0, 0, 0, 0)
  const answer = (url: URL) => {
    const list = (k: string) => (url.searchParams.get(k) ?? '').split(',').filter(Boolean)
    const lats = list('latitude'), lons = list('longitude'), names = list('hourly')
    const from = Date.parse(`${url.searchParams.get('start_hour')}:00Z`), to = Date.parse(`${url.searchParams.get('end_hour')}:00Z`)
    const stamps: number[] = []
    for (let t = from; t <= to; t += 3_600_000) stamps.push(t)
    return lats.map((lat, i) => {
      // The same place reads the same on every load.
      const seed = Math.abs(Math.sin(Number(lat) * 12.9898 + Number(lons[i]) * 78.233) * 43758.5453) % 1
      // One place in five runs a day behind the rest, so their best days differ.
      const late = seed > 0.8 ? 1 : 0
      // `spread` gives each place one of the three weeks, so the scores run the whole scale.
      const own = scenario === 'spread' ? [WEEKS.good, WEEKS.mixed, WEEKS.poor][Math.min(2, Math.floor(seed * 3))] : week
      const at = (t: number): Day => own[Math.max(0, Math.floor((t - first.getTime()) / 86_400_000) - late) % own.length]
      const read = (name: string, t: number) => {
        const [wind, temp, rain, humid, aqi] = at(t)
        const wave = Math.sin(((new Date(t).getHours() - 9) / 24) * 2 * Math.PI)
        if (name.startsWith('temperature')) return temp + wave * 4 + (seed - 0.5) * 18
        if (name === 'wind_direction_10m') return Math.round(200 + seed * 90)
        if (name.startsWith('wind_speed')) return Math.max(0, wind + wave * 3 + (((seed * 7.3) % 1) - 0.3) * 18)
        if (name === 'precipitation') return Math.round(rain * (0.6 + seed * 0.8) * 1000) / 1000
        if (name === 'snowfall') return temp < 34 ? rain * 7 * (0.6 + seed * 0.8) : 0
        if (name === 'freezing_level_height') return Math.max(400, (temp - 20) * 260 + seed * 1500)
        if (name.startsWith('relative_humidity')) return Number(/_(\d+)hPa$/.exec(name)?.[1] ?? 1013) >= 700 ? humid : 20
        if (name === 'us_aqi') return Math.round(aqi + seed * 14)
        return null
      }
      const unit = (n: string) => n.startsWith('temperature') ? '°F' : n.startsWith('wind_speed') ? 'mp/h' : n === 'freezing_level_height' ? 'ft' : n === 'precipitation' || n === 'snowfall' ? 'inch' : ''
      return {
        latitude: Number(lat), longitude: Number(lons[i]), elevation: 1500, utc_offset_seconds: 0,
        hourly_units: { time: 'iso8601', ...Object.fromEntries(names.map((n) => [n, unit(n)])) },
        hourly: { time: stamps.map((t) => new Date(t).toISOString().slice(0, 16)), ...Object.fromEntries(names.map((n) => [n, stamps.map((t) => read(n, t))])) },
      }
    })
  }
  const real = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), location.href)
    if (url.hostname.endsWith('open-meteo.com')) {
      const body = answer(url)
      return new Response(JSON.stringify(body.length === 1 ? body[0] : body), { headers: { 'content-type': 'application/json' } })
    }
    // No preview banner, which a reader of the real site never sees.
    if (url.pathname === '/api/config') return new Response('{}', { headers: { 'content-type': 'application/json' } })
    return real(input, init)
  }

  const button = (named: (b: HTMLButtonElement) => boolean) => [...document.querySelectorAll('button')].find(named)
  const view = ask.view === 'table' ? 'Show table only' : 'Show summary only'
  const steps: ((b: HTMLButtonElement) => boolean)[] = [
    (b) => b.textContent === 'Analyze' && !b.disabled && b.getAttribute('aria-disabled') !== 'true',
    (b) => b.getAttribute('aria-label') === view && !b.disabled,
  ]
  const timer = setInterval(() => {
    const next = button(steps[0])
    if (!next) return
    if (steps.length === 1 && next.getAttribute('aria-pressed') === 'true') { clearInterval(timer); return }
    next.click()
    steps.shift()
    if (steps.length === 0) clearInterval(timer)
  }, 250)
}
