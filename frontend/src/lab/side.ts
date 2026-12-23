// Lab only (#1131), design B: whether this screen is short and wide enough to
// stand its results beside the map. The root says so for the stylesheet.
import { useEffect, useState } from 'react'
import { useLab } from './state'

export function useLabSide(): boolean {
  const lab = useLab()
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (lab.layout !== 'b') { setOn(false); return }
    const q = window.matchMedia(`(max-width: 1023px) and (orientation: landscape) and (max-height: ${lab.sideBelow}px)`)
    const read = () => setOn(q.matches)
    read()
    q.addEventListener('change', read)
    return () => q.removeEventListener('change', read)
  }, [lab.layout, lab.sideBelow])
  useEffect(() => { document.documentElement.dataset.labSide = on ? 'on' : 'off' }, [on])
  return on
}
