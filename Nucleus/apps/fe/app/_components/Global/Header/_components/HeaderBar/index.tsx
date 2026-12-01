'use client'

import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import type React from 'react'
import { useRef } from 'react'
import { useActiveNavSync } from '../../_hooks/useActiveNavSync'
import { useVisibleNav } from '../../_hooks/useVisibleNav'
import { animateHeaderEntrance } from '../../_utils/animations'
import { DesktopNavEntries } from '../DesktopNavEntries'
import { MenuToggle } from '../MenuToggle'
import { MobileMenu } from '../MobileMenu'
import { NotificationBell } from '../NotificationBell'
import { ProfileMenu } from '../ProfileMenu'
import { ThemeToggle } from '../ThemeToggle'
import type { HeaderBarProps } from './types'

gsap.registerPlugin(useGSAP)

/*
 * The route guard that used to live in the header is gone: LoginChecker answers
 * that question, from the same rules (app/_utils/routeAccess) this menu reads.
 *
 * There is no search box. The old one accepted typing and did nothing; each
 * screen has its own filters, and those reach the server.
 */
export function HeaderBar({ navItems, navCategories }: HeaderBarProps): React.JSX.Element {
  const { categories, items } = useVisibleNav(navItems, navCategories)
  useActiveNavSync(categories, items)

  const headerRef = useRef<HTMLElement>(null)
  const logoRef = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLElement>(null)

  useGSAP(() => animateHeaderEntrance(logoRef.current, navRef.current), { scope: headerRef })

  return (
    /*
     * z-30, deliberately. z-[9998] put the bar above every dialog (z-40..z-60)
     * and hid the top of the user drawer, title and close button included. The
     * header is in normal flow, so it only has to outrank page content (z-20).
     */
    <header
      ref={headerRef}
      className="relative z-30 border-b border-slate-200 bg-white text-slate-900 shadow-sm dark:border-slate-600/50 dark:bg-gradient-to-r dark:from-slate-800 dark:via-slate-700 dark:to-slate-800 dark:text-white dark:shadow-xl"
    >
      <div className="pointer-events-none absolute inset-0 opacity-5">
        <div className="bg-grid-pattern absolute inset-0" />
      </div>

      <div className="relative z-10 px-3 py-3 xs:px-4 sm:px-6 sm:py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 sm:gap-6">
            <MenuToggle />
            <div ref={logoRef} className="flex items-center gap-3" />
          </div>

          <nav ref={navRef} className="hidden items-center gap-1 lg:flex xl:gap-2" aria-label="Ana menü">
            <DesktopNavEntries categories={categories} items={items} />
          </nav>

          <div className="flex items-center gap-1 xs:gap-2 sm:gap-3">
            <ThemeToggle />
            <NotificationBell />
            <ProfileMenu />
          </div>
        </div>

        <MobileMenu categories={categories} items={items} />
      </div>
    </header>
  )
}
