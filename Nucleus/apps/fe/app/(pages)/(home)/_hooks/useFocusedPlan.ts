'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { focusStep, PLAN_ROW_ATTR } from '../_utils/homeFocus'

const HIGHLIGHT_MS = 3500

type Input = { planId: string | null; focusKey: number; ready: boolean; found: boolean }

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Brings the plan the address names into view and highlights its rows for a
 * moment. `missing` is true when the tab's list loaded and the plan is not on it.
 */
export function useFocusedPlan({ planId, focusKey, ready, found }: Input): {
  highlightedId: string | null
  missing: boolean
} {
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)
  const handledKey = useRef<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const settle = useEffectEvent(() => {
    const step = focusStep({ planId, ready, found, handledKey: handledKey.current, focusKey })
    // While a list loads (a tab switched by hand included) the old "not in this tab" note no longer applies.
    if (step === 'wait') {
      setMissing(false)
      return
    }
    if (step === 'done') return
    if (timer.current) clearTimeout(timer.current)
    handledKey.current = step === 'clear' ? null : focusKey
    setMissing(step === 'missing')
    if (step !== 'scroll' || !planId) {
      setHighlightedId(null)
      return
    }
    const row = document.querySelector<HTMLElement>(`[${PLAN_ROW_ATTR}="${planId}"]`)
    row?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    row?.focus({ preventScroll: true })
    setHighlightedId(planId)
    timer.current = setTimeout(() => setHighlightedId(null), HIGHLIGHT_MS)
  })

  useEffect(() => {
    settle()
  }, [planId, focusKey, ready, found])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )

  return { highlightedId, missing }
}
