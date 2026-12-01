'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useEffectEvent } from 'react'
import { type HomeFocus, parseHomeFocus } from '../_utils/homeFocus'

/**
 * Reports `?tab=` and `?planId=` whenever the address changes, also while the
 * visitor is already on "/". Renders nothing; it sits in its own Suspense
 * boundary because `useSearchParams` needs one on a prerendered page.
 */
export function HomeUrlFocus({ onChange }: { onChange: (focus: HomeFocus) => void }): null {
  const search = useSearchParams().toString()
  const report = useEffectEvent(() => onChange(parseHomeFocus(search)))
  useEffect(() => {
    report()
  }, [search])
  return null
}
