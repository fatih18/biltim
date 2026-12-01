import { describe, expect, it } from 'bun:test'
import { THEME_BOOT_SCRIPT } from './index'

/** Runs the boot script against a fake root and storage. */
function bootWith(stored: string | null, throws = false): boolean {
  const classes = new Set<string>()
  const document = {
    documentElement: { classList: { toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)) } },
  }
  const localStorage = {
    getItem: (key: string) => {
      if (throws) throw new Error('blocked')
      return key === 'nucleus-theme' ? stored : null
    },
  }
  new Function('document', 'localStorage', THEME_BOOT_SCRIPT)(document, localStorage)
  return classes.has('dark')
}

describe('theme before first paint, on every page (Kadraj: dark was not reachable on the sign-in page)', () => {
  it('dark only when dark was chosen', () => {
    expect(bootWith('dark')).toBe(true)
    expect(bootWith('light')).toBe(false)
    expect(bootWith(null)).toBe(false)
  })
  it('unreadable storage stays light and does not throw', () => {
    expect(bootWith('dark', true)).toBe(false)
  })
})
