// Runs before the app inside a lab frame: made-up weather in place of
// Open-Meteo, the lab page's settings as they arrive, and the presses that
// bring the frame to the state the lab wants to show.
import { API, SCENARIOS } from './spec'
import { setLab } from './state'
import './lab.css'

// `lab|<scenario>`, the name the lab page gives its frames.
const [tag, scenario = ''] = window.name.split('|')
if (tag === 'lab') {
  try {
    sessionStorage.clear()
    // The lab page keeps its own settings in this origin's storage, so only the app's keys go.
    for (const key of Object.keys(localStorage)) if (key.startsWith('bluebird_forecast_')) localStorage.removeItem(key)
    localStorage.setItem('bluebird_forecast_welcomed', '1')
    localStorage.setItem('bluebird_forecast_avalanche_agreed', JSON.stringify({ terms: 1, at: Date.now() - 1000 }))
  } catch { /* private mode */ }
  window.addEventListener('message', (e: MessageEvent<{ lab?: Parameters<typeof setLab>[0]; theme?: Parameters<typeof setLab>[1] }>) => {
    if (e.data?.lab && e.data.theme) setLab(e.data.lab, e.data.theme)
  })

  // A day's weather: wind mph, temperature F, rain in/hr, humidity aloft, AQI.
  type Day = [number, number, number, number, number]
  const week: Day[] = [[17, 14, 0.01, 40, 30], [34, 9, 0.12, 99, 35], [16, 11, 0, 60, 40], [7, 8, 0, 20, 42], [13, 10, 0, 99, 50], [38, 6, 0.2, 99, 30], [25, 9, 0.03, 99, 28]]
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
      const late = seed > 0.8 ? 1 : 0
      const at = (t: number): Day => week[Math.max(0, Math.floor((t - first.getTime()) / 86_400_000) - late) % week.length]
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
  const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
  const real = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), location.href)
    if (url.hostname.endsWith('open-meteo.com')) {
      const body = answer(url)
      return json(body.length === 1 ? body[0] : body)
    }
    // No preview banner, which a reader of the real site never sees.
    if (url.pathname === '/api/config') return json({})
    const own = API(url, init)
    if (own !== undefined) return json(own)
    return real(input, init)
  }

  // Each step waits for its control, presses it once, and hands over to the next.
  const steps = [...(SCENARIOS[scenario] ?? [])]
  const timer = setInterval(() => {
    if (steps.length === 0) { clearInterval(timer); return }
    const el = steps[0](document)
    if (el === 'skip') { steps.shift(); return }
    if (!el) return
    el.click()
    steps.shift()
  }, 250)
}
