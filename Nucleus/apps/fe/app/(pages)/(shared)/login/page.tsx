'use client'

import Image from 'next/image'
import { Suspense } from 'react'
import { AbstractAnimatedBackground } from '@/app/_components'
import { BrandPanel } from './_components/BrandPanel'
import { LoginForm } from './_components/LoginForm'
import { MicrosoftSignIn } from './_components/MicrosoftSignIn'
import { SsoErrorNotice } from './_components/SsoErrorNotice'

export default function Login() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <section className="relative grid min-h-screen grid-cols-1 lg:grid-cols-[minmax(460px,1fr)_1.5fr]">
        {/* Phone to tablet: the animated background sits behind the form. */}
        <div className="absolute inset-0 lg:hidden">
          <AbstractAnimatedBackground />
          <div className="absolute inset-0 bg-white/92 dark:bg-slate-950/70" />
          <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-white/60 dark:from-slate-950/70 dark:via-slate-950/40 dark:to-slate-950/80" />
        </div>

        <div className="relative z-10 flex flex-col justify-center px-5 py-12 sm:px-12 lg:px-12 xl:px-16">
          <div className="mx-auto w-full max-w-md sm:max-w-[420px]">
            <div className="mb-10 lg:hidden">
              <div className="mx-auto flex w-fit items-center gap-3">
                <Image src="/logo.png" alt="Biltim 5S" width={96} height={96} className="dark:hidden" />
                <Image src="/white-logo.png" alt="" aria-hidden width={96} height={96} className="hidden dark:block" />
              </div>
            </div>

            <div className="rounded-3xl border border-slate-300 bg-slate-50 px-5 pb-10 pt-9 shadow-xl shadow-slate-950/60 backdrop-blur dark:border-slate-800 dark:bg-slate-900/60 xs:px-8">
              <header className="mb-8">
                <p className="text-center text-[11px] font-semibold uppercase tracking-[0.32em] text-slate-600 dark:text-slate-400">
                  Hoşgeldiniz
                </p>
                <h1 className="mt-3 text-center text-3xl font-semibold text-slate-900 dark:text-slate-100 sm:text-4xl">
                  Giriş Yap
                </h1>
              </header>

              {/* useSearchParams needs a Suspense boundary on a prerendered page. */}
              <Suspense fallback={null}>
                <SsoErrorNotice />
              </Suspense>
              <LoginForm />
              <MicrosoftSignIn />
            </div>

            <p className="mt-6 text-center text-[11px] text-slate-600 dark:text-slate-400">
              © {new Date().getFullYear()} Biltim • Güvenli giriş
            </p>
          </div>
        </div>

        <BrandPanel />
      </section>
    </main>
  )
}
