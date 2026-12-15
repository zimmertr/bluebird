import { useEffect, useState } from 'react'
import { type KeyboardRoom, keyboardRoom } from '../utils/keyboardInset'

const NONE: KeyboardRoom | null = null

/**
 * What a phone's keyboard covers while `on` (PR 1048, task 11; record 0371),
 * read off the visual viewport as it moves, or null where nothing is covered
 * or the browser has no visual viewport. A menu sheet lifts itself by it, so
 * the matches under its search box stand above the keyboard.
 */
export function useKeyboardRoom(on: boolean): KeyboardRoom | null {
  const [room, setRoom] = useState<KeyboardRoom | null>(NONE)
  useEffect(() => {
    const vv = typeof window === 'undefined' ? undefined : window.visualViewport
    if (!on || !vv) return
    const read = () => {
      const next = keyboardRoom(window.innerHeight, vv.height, vv.offsetTop)
      setRoom((prev) =>
        next.insetPx === 0 ? null : prev?.insetPx === next.insetPx && prev.visiblePx === next.visiblePx ? prev : next,
      )
    }
    read()
    vv.addEventListener('resize', read)
    vv.addEventListener('scroll', read)
    return () => {
      vv.removeEventListener('resize', read)
      vv.removeEventListener('scroll', read)
      setRoom(NONE)
    }
  }, [on])
  return room
}
