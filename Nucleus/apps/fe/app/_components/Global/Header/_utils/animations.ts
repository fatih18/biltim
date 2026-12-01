import { gsap } from 'gsap'

/** Logo slides in and floats; the desktop menu entries rise in one after another. */
export function animateHeaderEntrance(logo: HTMLElement | null, nav: HTMLElement | null): undefined {
  if (logo) {
    gsap.fromTo(logo, { x: -100, opacity: 0 }, { x: 0, opacity: 1, duration: 0.8, ease: 'power3.out' })
    gsap.to(logo, { y: -5, duration: 2, repeat: -1, yoyo: true, ease: 'power1.inOut', delay: 0.8 })
  }

  const entries = nav ? Array.from(nav.children) : []
  if (!nav || entries.length === 0) return undefined
  gsap.set(entries, { y: 20, opacity: 0, scale: 0.9 })
  gsap.set(nav, { opacity: 1, visibility: 'visible' })
  gsap.to(entries, {
    y: 0,
    opacity: 1,
    scale: 1,
    duration: 0.6,
    stagger: 0.1,
    ease: 'power2.out',
    delay: 0.1,
  })
  return undefined
}

/** The mobile menu unfolds downward and its entries slide in from the left. */
export function animateMobileMenu(menu: HTMLElement | null, isOpen: boolean): undefined {
  if (!menu) return undefined
  if (!isOpen) {
    gsap.to(menu, {
      height: 0,
      opacity: 0,
      duration: 0.3,
      ease: 'power2.in',
      onComplete: () => void gsap.set(menu, { display: 'none' }),
    })
    return undefined
  }

  gsap.set(menu, { display: 'block' })
  gsap.fromTo(menu, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: 0.5, ease: 'power2.out' })
  const entries = Array.from(menu.children)
  if (entries.length > 0) {
    gsap.from(entries, { x: -50, opacity: 0, duration: 0.4, stagger: 0.05, ease: 'power2.out', delay: 0.1 })
  }
  return undefined
}

/** The profile panel pops out of its button. */
export function animateProfilePanel(panel: HTMLElement | null, isOpen: boolean): undefined {
  if (!panel) return undefined
  if (!isOpen) {
    gsap.to(panel, {
      scale: 0.8,
      opacity: 0,
      y: -20,
      duration: 0.2,
      ease: 'power2.in',
      onComplete: () => void gsap.set(panel, { display: 'none' }),
    })
    return undefined
  }

  gsap.set(panel, { display: 'block' })
  gsap.fromTo(
    panel,
    { scale: 0.8, opacity: 0, y: -20 },
    { scale: 1, opacity: 1, y: 0, duration: 0.3, ease: 'back.out(1.7)' }
  )
  return undefined
}

/** A short pulse on the menu entry that was just chosen. */
export function pulseNavEntry(navId: string): undefined {
  gsap.to(`.nav-item-${navId}`, { scale: 1.1, duration: 0.2, yoyo: true, repeat: 1, ease: 'power2.inOut' })
  return undefined
}
