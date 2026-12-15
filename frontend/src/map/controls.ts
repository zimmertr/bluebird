/**
 * The map's controls: the compass, the geolocate button, the zoom pair, the
 * scale, and the attribution, and the one MapLibre default this app turns off.
 *
 * A desk stands them in the map's bottom-right corner (`MapCorner`, record
 * 0174), as Google Maps does: the compass, the locate button and the zoom pair
 * in a column over the credit strip, which carries the scale at its end. A
 * phone stands the compass, 3D and the locate button over its Analyze button
 * (`PhoneFoot`, record 0433) and its scale and (i) at the bottom left, and shows no
 * zoom pair, since a pinch zooms there (#696): the pair waits in the library's
 * top-right corner, which `map.css` hides it in. `MapView` moves each control
 * into its slot (`placeControl`).
 *
 * The fifth button is the app's own, the 3D switch (#799, `TerrainControl`),
 * a MapLibre control so it stands among the library's and moves with them,
 * under the compass at either width.
 *
 * Every button wears the app's map button (`MAP_ROUND_BUTTON`, record 0147),
 * the zoom pair the same chrome joined (`MAP_ZOOM_PAIR`), and the credits
 * the app's floating box (`MAP_CREDIT`): the markup is the library's, so the
 * roles are handed to it here, where it is made.
 */
import {
  AttributionControl,
  GeolocateControl,
  NavigationControl,
  ScaleControl,
} from 'maplibre-gl'
import type * as maplibregl from 'maplibre-gl'
import { DISABLED, MAP_CREDIT, MAP_ROUND_BUTTON, MAP_TERRAIN_BUTTON, MAP_ZOOM_PAIR } from '../styles'
import { logoUrl } from '../logo'
import { wireCreditCard } from './creditCard'

/** The controls `MapView` stands in slots: over a phone's Analyze and in a desk's corner. */
export interface MapControls {
  compass: NavigationControl
  locate: GeolocateControl
  /** The zoom pair, which only a desk's corner stands. */
  zoom: NavigationControl
  scale: ScaleControl
  /** The 3D button, under the compass at either width. */
  terrain: TerrainControl
}

/** A desk's corner (`MapCorner`): a slot for each control it stands. */
export interface CornerSlots {
  compass: HTMLElement
  /** Under the compass, for the 3D button. */
  terrain: HTMLElement
  locate: HTMLElement
  zoom: HTMLElement
  /** In the credit line, for the attribution. */
  credit: HTMLElement
  /** At the credit line's end, for the scale. */
  scale: HTMLElement
}

/** A library corner, where a control stands while no slot holds it. */
type Corner = 'top-right' | 'bottom-left' | 'bottom-right'

/** Hands a role to markup the library made, one class at a time. */
function dress(element: Element | null | undefined, role: string): void {
  element?.classList.add(...role.split(/\s+/).filter(Boolean))
}

/** Every button a control drew, in the app's map button. */
function dressButtons(container: HTMLElement | undefined): void {
  container?.querySelectorAll('button').forEach((button) => dress(button, MAP_ROUND_BUTTON))
}

/**
 * The zoom pair joined (`MAP_ZOOM_PAIR`), each half greyed while the library
 * disables it at either end of the zoom, as the idle compass is.
 */
function dressZoomPair(container: HTMLElement | undefined): void {
  dress(container?.querySelector('.maplibregl-ctrl-zoom-in'), `${MAP_ZOOM_PAIR.in} ${DISABLED}`)
  dress(container?.querySelector('.maplibregl-ctrl-zoom-out'), `${MAP_ZOOM_PAIR.out} ${DISABLED}`)
}

/**
 * The 3D button (#799): the word `3D` on a map button (`MAP_TERRAIN_BUTTON`),
 * pressed while the map stands the ground up. The switch is the overlays'
 * (`useMapOverlays`), so the button, the link and the map read one value: a
 * press asks for the other state through `onChange`, and the map hands the
 * answer back through `setPressed`. A control of the library's kind, so it
 * stands in the slots the library's own buttons stand in. It carries no
 * `title`: the library gives its own buttons one, and a tooltip does not
 * exist on touch (record 0064).
 */
export class TerrainControl implements maplibregl.IControl {
  _container?: HTMLElement
  private button?: HTMLButtonElement
  private pressed = false

  constructor(private readonly onChange: (on: boolean) => void) {}

  onAdd(map: maplibregl.Map): HTMLElement {
    const doc = map.getContainer().ownerDocument
    // The library's group, so the button takes the rules `map.css` gives the
    // library's: no box of its own, no margin in a slot, the 44px rim.
    const container = doc.createElement('div')
    container.className = 'maplibregl-ctrl maplibregl-ctrl-group'
    const button = doc.createElement('button')
    button.type = 'button'
    button.textContent = '3D'
    button.setAttribute('aria-label', '3D terrain')
    dress(button, MAP_TERRAIN_BUTTON)
    button.addEventListener('click', () => this.onChange(!this.pressed))
    container.appendChild(button)
    this._container = container
    this.button = button
    this.setPressed(this.pressed)
    return container
  }

  onRemove(): void {
    this._container?.remove()
    this._container = undefined
    this.button = undefined
  }

  /** Lit while the 3D terrain is on (`aria-pressed`, which `map.css` fills). */
  setPressed(on: boolean): void {
    this.pressed = on
    this.button?.setAttribute('aria-pressed', String(on))
  }
}

export function addControls(map: maplibregl.Map, deps: { onTerrainChange: (on: boolean) => void }): MapControls {
  // Shift is the pinning modifier for popups (`isPinning` in map/popups.ts), and
  // MapLibre spends shift on box zoom by default — it starts a drag-zoom on
  // shift+mousedown and swallows the click that would have opened one. Box
  // zoom has no affordance and no discoverability; the scroll wheel, the
  // a trackpad's pinch and a finger's all do the same job, so the modifier is better
  // spent on something the panel actually tells you about.
  map.boxZoom.disable()
  // The compass and the zoom pair as two controls rather than the library's
  // one group, so each stands in a slot of its own: a phone shows the compass
  // alone, and a desk's column has the locate button between the two.
  const compass = new NavigationControl({ showZoom: false })
  map.addControl(compass, 'top-right')
  dressButtons(compass._container)
  idleCompassWhileNorthUp(map, compass._container)
  // MapLibre's own geolocate button, not a hand-rolled control: it wears
  // the same chrome as the compass, and its
  // permission/error/busy states come with the library instead of being
  // re-implemented badly. Nothing asks for location until it is pressed.
  const locate = new GeolocateControl({ positionOptions: { enableHighAccuracy: true } })
  map.addControl(locate, 'top-right')
  dressButtons(locate._container)
  // The app's own button, which stands among the library's at both widths.
  const terrain = new TerrainControl(deps.onTerrainChange)
  map.addControl(terrain, 'top-right')
  const zoom = new NavigationControl({ showCompass: false })
  map.addControl(zoom, 'top-right')
  dressZoomPair(zoom._container)
  // The scale's corner is the bottom left, where a phone's stands beside the
  // (i) in the one band the map's bottom chrome reserves (`TRANSPORT_GAP_PX`
  // in `utils/results/resultsSheet.ts`). A desk's stands at the end of the credit line
  // in the bottom-right corner instead (`MapCorner`).
  const scale = new ScaleControl({ maxWidth: SCALE_MAX_WIDTH_PX })
  map.addControl(scale, 'bottom-left')
  return { compass, locate, zoom, scale, terrain }
}

/**
 * Stands a control in `slot`, or back in its library corner when there is
 * none: the moment before a phone's rows or a desk's corner mount, after they
 * go, and a phone's zoom pair, which has no slot. The control's own element
 * is moved rather than a second one built, so its states and its permission
 * prompt stay the library's; the library keeps its handle on the element
 * wherever it stands, and removes it from wherever it is when the map goes.
 * Back in its corner it takes the place it was added in: the compass first in
 * the top right (`first`), and every other control after what is there.
 */
export function placeControl(
  map: maplibregl.Map,
  control: { _container?: HTMLElement },
  slot: HTMLElement | null,
  { first = false, corner = 'top-right' }: { first?: boolean; corner?: Corner } = {},
): void {
  const element = control._container
  if (!element) return
  // A control in its library corner is something a card keeps clear of, as
  // a phone's scale and its (i) are on the Analyze button's row; one in a
  // slot is inside a surface that is marked already (`MapRows`, `MapCorner`),
  // and marking it too would count its box twice in the fit, which takes
  // what it avoids as disjoint (`visibleArea` in `utils/popup/popupFit.ts`).
  element.toggleAttribute('data-map-overlay', !slot)
  const home = slot ?? map.getContainer().querySelector(`.maplibregl-ctrl-${corner}`)
  if (!home || element.parentElement === home) return
  if (first && !slot) home.prepend(element)
  else home.appendChild(element)
}

/**
 * The widest the scale bar draws, which is the width of its box at the end
 * of a desk's credit strip (`MAP_CORNER.scale`).
 *
 * 120px, 20 over the library's default, so the label fits the app's 11px
 * floor (record 0222): the bar draws as narrow as half this width, and at 11px
 * `1000 km` needed about 52px of the 50px a 100px bar left it
 * (`e2e/scaleBar.spec.ts`). It was 110 until the app's face became Inter
 * (record 0304), whose `1000 km` ran 2.6px past a 55px bar in the browser
 * suite's Chromium; at 60 it clears.
 */
export const SCALE_MAX_WIDTH_PX = 120

/**
 * The class `map.css` hides a phone's compass under, set on the compass button
 * itself while the map is north-up and flat (#687). On the button rather than
 * on the map's container, because on a phone the button stands outside the
 * container, in the chip row (record 0147). Exported so the test names the
 * same class the stylesheet does.
 */
export const COMPASS_IDLE_CLASS = 'compass-idle'

/**
 * Idles the compass while pressing it would do nothing. MapLibre's compass
 * resets the bearing and the pitch, so at bearing 0 and pitch 0 it is a button
 * with no effect, and it wakes the moment a rotate or a tilt gives it one.
 * Idle, it is disabled at both widths and greyed at a desk (`DISABLED`),
 * where it keeps its place in the corner's column so the column keeps one
 * shape (record 0174). On a phone `map.css` hides it under
 * `COMPASS_IDLE_CLASS`, so the chip row's end stays the map's. A compass that idles under the keyboard, as a press on
 * it does, hands the keyboard to the map rather than dropping it on the page.
 * The library has no option for any of this; the markup is the library's.
 */
function idleCompassWhileNorthUp(map: maplibregl.Map, container: HTMLElement | undefined): void {
  const compass = container?.querySelector<HTMLButtonElement>('.maplibregl-ctrl-compass')
  if (!compass) return
  dress(compass, DISABLED)
  const sync = () => {
    const idle = map.getBearing() === 0 && map.getPitch() === 0
    if (idle && compass.ownerDocument?.activeElement === compass) map.getCanvas().focus()
    compass.classList.toggle(COMPASS_IDLE_CLASS, idle)
    compass.disabled = idle
  }
  map.on('rotate', sync)
  map.on('pitch', sync)
  sync()
}

/**
 * The Open-Meteo credit, a standing member of the map's attribution line
 * (#687). CC BY 4.0 asks for it beside the data, and every forecast the app
 * draws (markers, the grid, the table and the chart) is Open-Meteo's, so it
 * stands with the credits the map always carries, with or without a report and
 * in every results mode. It stood in the results bar, and briefly in the
 * table's foot, where under a short table it read as a stray link and the
 * chart had no foot of its own to carry it (the maintainer, 2026-10-13, #709).
 * The bare host, because Open-Meteo's licence page gives its wording as an
 * example rather than as required, with the © every credit on the map wears
 * (record 0432).
 */
export const OPEN_METEO_ATTRIBUTION =
  '<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">© Open-Meteo.com</a>'

/**
 * The map library's credit, which the control would draw itself without the
 * mark. MapLibre asks for none, and a credit is what its own default is, so
 * it stays, worded as the others are (record 0432).
 */
export const MAPLIBRE_ATTRIBUTION =
  '<a href="https://maplibre.org/" target="_blank" rel="noopener noreferrer">© MapLibre</a>'

/**
 * The app's mark, which leads the credits (record 0405): the logo and
 * `Bluebird Forecast`, so the name stays on the map with the controls card
 * shut, the way Google Maps keeps its own at the head of its credits. In the
 * library's control rather than beside it, so it stands on a desk's one strip
 * and heads the card a phone's (i) opens, which is shut until pressed.
 * Hidden from a screen reader, which hears the name from the page's title and
 * the card's heading.
 */
export function creditMark(doc: Document, compact: boolean): HTMLElement {
  const shape = compact ? 'card' : 'strip'
  const mark = doc.createElement('span')
  mark.setAttribute('aria-hidden', 'true')
  dress(mark, MAP_CREDIT.mark[shape])
  const logo = doc.createElement('img')
  logo.setAttribute('src', logoUrl)
  logo.setAttribute('alt', '')
  logo.setAttribute('width', '256')
  logo.setAttribute('height', '256')
  dress(logo, MAP_CREDIT.logo[shape])
  const word = doc.createElement('span')
  word.textContent = 'Bluebird Forecast'
  dress(word, MAP_CREDIT.word)
  mark.append(logo, word)
  return mark
}

/**
 * The attribution, spelled out along a desk's foot and behind the library's
 * own (i) on a phone, folded until it is pressed. OpenStreetMap's guideline
 * asks a small screen to show its credit before the reader starts using the
 * map and lets it fold after, or to carry it on a splash screen: the welcome
 * message, which every first visit opens on, carries it (`WelcomeModal`,
 * record 0432). Returns the control, so the caller can take it down when the width
 * changes: `compact` is read once, when the control is constructed.
 */
export function addAttribution(map: maplibregl.Map, compact: boolean): AttributionControl {
  // The library draws these two before the sources' credits, so the line
  // reads MapLibre, then Open-Meteo, then the basemap's.
  const control = new AttributionControl({
    compact,
    customAttribution: [MAPLIBRE_ATTRIBUTION, OPEN_METEO_ATTRIBUTION],
  })
  // A compact credit stands beside the scale at the bottom left on a phone
  // (#696), so the right of the map's foot is map (`map.css`). A desk's
  // stands at the bottom right until `MapView` moves it into the corner's
  // credit strip (`MapCorner`).
  map.addControl(control, compact ? 'bottom-left' : 'bottom-right')
  // The app's chrome (record 0147): the credits on the floating box, their
  // (i) a round dark button. `map.css` takes the box off a folded card.
  dress(control._container, MAP_CREDIT.card)
  dress(control._compactButton, MAP_CREDIT.button)
  // Before the credits rather than in them: the library rewrites the inner
  // line whenever a source's credit changes, and would drop the mark.
  const inner = control._innerContainer
  inner?.before(creditMark(inner.ownerDocument, compact))
  // The library adds a compact attribution OPEN and folds it on the first
  // drag (maplibre-gl 6.8, `_updateCompact` and `_updateCompactMinimize`
  // in attribution_control.ts), so until the reader moved the map the
  // whole licence line ran across the band the (i) exists to keep small.
  // Fold it on add. This is the library's own folded state: the class is
  // the one its toggle removes, and `open` stays set as its toggle leaves
  // it, so the (i) opens and closes it exactly as before.
  map.getContainer()
    .querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')
    ?.classList.remove('maplibregl-compact-show')
  if (compact) wireCreditCard(control._container, control._compactButton)
  return control
}
