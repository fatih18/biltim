'use client'

import { Moon, Sun } from 'lucide-react'
import type React from 'react'
import { useEffect, useEffectEvent, useState } from 'react'
import { ICON_BUTTON } from '../../_utils/styles'
import { applyThemeClass, readStoredLight, storeTheme } from '../../_utils/theme'

/** Madde 11: light/dark switch, remembered under `nucleus-theme`. */
export function ThemeToggle(): React.JSX.Element {
  const [isLight, setIsLight] = useState(true)

  const syncFromStorage = useEffectEvent(() => {
    const light = readStoredLight()
    if (light === null) return
    setIsLight(light)
    applyThemeClass(light)
  })

  useEffect(() => {
    syncFromStorage()
  }, [])

  function toggle(): undefined {
    const next = !isLight
    storeTheme(next)
    applyThemeClass(next)
    setIsLight(next)
    return undefined
  }

  const label = isLight ? 'Koyu temaya geç' : 'Açık temaya geç'
  return (
    <button type="button" onClick={toggle} className={ICON_BUTTON} title={label} aria-label={label}>
      {isLight ? <Moon size={20} aria-hidden="true" /> : <Sun size={20} aria-hidden="true" />}
    </button>
  )
}
