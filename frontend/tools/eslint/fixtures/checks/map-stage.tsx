// Must trip: an effect, and no overlay, legend, rows, foot, split, popover or player.
import { useEffect } from 'react'
export const Stage = () => {
  useEffect(() => {}, [])
  return <div />
}
