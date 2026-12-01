'use client'

import { KeyRound, LogOut } from 'lucide-react'
import type React from 'react'
import { UserAvatar } from '../UserAvatar'
import type { ProfilePanelProps } from './types'

/** The account panel under the profile button. GSAP animates it in and out. */
export function ProfilePanel({
  ref,
  isOpen,
  name,
  pictureSrc,
  onChangePassword,
  onLogout,
}: ProfilePanelProps): React.JSX.Element {
  return (
    <div
      ref={ref}
      className="absolute right-0 z-50 mt-2 hidden w-56 rounded-xl bg-white shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:shadow-black/40 dark:ring-white/10"
      style={{ display: isOpen ? 'block' : 'none' }}
    >
      <div className="rounded-t-xl border-b border-slate-200 bg-slate-50 p-4 dark:border-transparent dark:bg-gradient-to-r dark:from-slate-600 dark:to-slate-700">
        <UserAvatar
          alt={name}
          size={64}
          className="mx-auto mb-2 rounded-full border-4 border-white dark:border-slate-800"
          src={pictureSrc}
        />
        <p className="text-center font-semibold text-slate-900 dark:text-white">{name}</p>
      </div>
      <div className="p-2">
        <button
          type="button"
          onClick={onChangePassword}
          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-4 py-2 text-left text-slate-700 transition-colors duration-200 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
        >
          <KeyRound size={16} aria-hidden="true" />
          <span>Şifremi Değiştir</span>
        </button>
        <hr className="my-2 border-slate-200 dark:border-slate-700" />
        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-4 py-2 text-left text-red-600 transition-colors duration-200 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
        >
          <LogOut size={16} aria-hidden="true" />
          <span>Çıkış Yap</span>
        </button>
      </div>
    </div>
  )
}
