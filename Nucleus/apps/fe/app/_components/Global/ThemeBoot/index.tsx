import { THEME_STORAGE_KEY } from '../Header/_utils/theme'

/*
 * The stored theme, applied before the first paint on EVERY page. The header's
 * switch (ThemeToggle) applied it only where the header is drawn, so the sign-in
 * page and every page before the header mounted came up light for a person who
 * chose dark, and flashed light on each load. An absent or unreadable choice is
 * light, the default theme, as readStoredLight says.
 */
export const THEME_BOOT_SCRIPT = `try{document.documentElement.classList.toggle('dark',localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==='dark')}catch(e){}`

export function ThemeBoot() {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed string of this file, no user input.
  return <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
}
