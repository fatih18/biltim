import { type RefObject, useEffect, useEffectEvent } from 'react'

/** Calls `onOutside` on every mouse press that lands outside `ref`. */
export function useClickOutside(ref: RefObject<HTMLElement | null>, onOutside: () => void): void {
  const handlePress = useEffectEvent((event: MouseEvent) => {
    const element = ref.current
    if (element && event.target instanceof Node && !element.contains(event.target)) onOutside()
  })

  useEffect(() => {
    const listener = (event: MouseEvent) => handlePress(event)
    document.addEventListener('mousedown', listener)
    return () => document.removeEventListener('mousedown', listener)
  }, [])
}
