'use client'

import { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'
import { useGSAP } from '@gsap/react'
import { useStore } from '@store/globalStore'
import { useHeaderStore } from '@store/headerStore'
import { ChevronDown } from 'lucide-react'
import { useRouter } from 'next/navigation'
import type React from 'react'
import { useRef, useState } from 'react'
import { ChangePasswordModal } from '../../../ChangePasswordModal'
import { useClickOutside } from '../../_hooks/useClickOutside'
import { animateProfilePanel } from '../../_utils/animations'
import { startLogout } from '../../_utils/logout'
import { profileNameOf, profilePictureSrc } from '../../_utils/profile'
import { ProfilePanel } from '../ProfilePanel'
import { UserAvatar } from '../UserAvatar'

/** The signed-in person's button, their account panel and the password dialog. */
export function ProfileMenu(): React.JSX.Element {
  const globalStore = useStore()
  const headerStore = useHeaderStore()
  const actions = useGenericApiActions()
  const router = useRouter()
  const [isChangePasswordOpen, setChangePasswordOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const isOpen = headerStore.ui.isProfileOpen
  const name = profileNameOf(globalStore.user)
  const pictureSrc = profilePictureSrc(globalStore.user)

  // The wrapper, not the panel: a press on the button itself must toggle, not close and reopen.
  useClickOutside(wrapperRef, () => {
    if (headerStore.ui.isProfileOpen) headerStore.updateUi({ isProfileOpen: false })
  })

  useGSAP(() => animateProfilePanel(panelRef.current, isOpen), { dependencies: [isOpen], scope: wrapperRef })

  function logout(): undefined {
    return startLogout(actions, globalStore, router)
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => headerStore.updateUi({ isProfileOpen: !isOpen })}
        aria-expanded={isOpen}
        className="flex min-h-11 items-center gap-2 rounded-lg px-1.5 py-1.5 transition-all duration-300 hover:bg-slate-200 xs:px-2 sm:gap-3 sm:px-3 dark:hover:bg-white/10"
      >
        <UserAvatar
          alt={name}
          size={32}
          className="rounded-full border-2 border-slate-300 dark:border-slate-700"
          src={pictureSrc}
        />
        {/* Read aloud at every width, shown from `sm`: the initials beside it are decorative. */}
        <span className="sr-only text-left text-sm font-medium sm:not-sr-only">{name}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <ProfilePanel
        ref={panelRef}
        isOpen={isOpen}
        name={name}
        pictureSrc={pictureSrc}
        onChangePassword={() => {
          headerStore.updateUi({ isProfileOpen: false })
          setChangePasswordOpen(true)
          return undefined
        }}
        onLogout={logout}
      />

      {/*
        Şifre değişince sunucu bu oturumu da kapatıyor; modal ne olduğunu
        söyledikten sonra buradaki normal çıkış yolu çalışıyor (store temizlenir,
        /login açılır). Ayrı bir yönlendirme yazılmadı ki iki çıkış yolu olmasın.
      */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onSignedOut={() => {
          setChangePasswordOpen(false)
          logout()
        }}
      />
    </div>
  )
}
