export const THEME_STORAGE_KEY = 'nucleus-theme'

/** Light is the base and dark is the override, so the class marks DARK. */
export function applyThemeClass(isLight: boolean): undefined {
  if (typeof document === 'undefined') return undefined
  document.documentElement.classList.toggle('dark', !isLight)
  return undefined
}

/** The stored choice; an absent one is light (the default theme). Null when storage is unreadable. */
export function readStoredLight(): boolean | null {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) !== 'dark'
  } catch {
    return null
  }
}

export function storeTheme(isLight: boolean): undefined {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, isLight ? 'light' : 'dark')
  } catch {
    // Private mode or a full quota: the choice lasts for this page only.
  }
  return undefined
}
