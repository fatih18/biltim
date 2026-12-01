import Image from "next/image";
import { AbstractAnimatedBackground } from "@/app/_components";

/*
 * The right half of the login screen from `lg` up: the spinning mark and the
 * product line. Every scrim sits BEHIND the artwork; an earlier version closed
 * with a third overlay after the logo and dimmed the very thing it set off.
 * The artwork ships dark navy, invisible on the dark scrim, so
 * `brightness-0 invert` repaints it white in both themes.
 */
export function BrandPanel() {
  return (
    <div className="relative hidden overflow-hidden lg:block">
      <AbstractAnimatedBackground />
      <div className="absolute inset-0 bg-slate-950/70" />
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950/30 via-transparent to-slate-950/45" />

      <div className="relative z-10 flex h-full flex-col border-l border-slate-300 dark:border-slate-800">
        <div className="relative flex w-full flex-1 items-center justify-center">
          <div className="absolute inset-0 m-auto size-fit opacity-70" style={{ animation: "slowSpin 22s linear infinite" }}>
            <Image src="/outer-logo.png" alt="" aria-hidden width={280} height={280} className="h-[280px] w-[280px] brightness-0 invert" />
          </div>
          <div className="relative">
            <Image
              src="/inner-logo.png"
              alt=""
              aria-hidden
              width={228}
              height={228}
              className="h-[228px] w-[228px] brightness-0 invert drop-shadow-[0_18px_60px_rgba(0,0,0,0.55)]"
            />
          </div>
        </div>

        <div className="relative z-10 px-16 pb-20 text-center">
          <Image src="/logo-label.png" alt="Biltim 5S" width={220} height={34} className="mx-auto h-[34px] w-[220px] brightness-0 invert" />
          <p className="mx-auto mt-6 max-w-md text-balance text-sm leading-relaxed text-white/70">
            Saha denetimlerini planlayın, bulguları kayıt altına alın, iyileştirici faaliyetleri kapanışına kadar takip edin.
          </p>
        </div>
      </div>
    </div>
  );
}
