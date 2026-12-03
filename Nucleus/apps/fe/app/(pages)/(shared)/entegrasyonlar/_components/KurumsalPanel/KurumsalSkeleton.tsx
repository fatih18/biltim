import { Skeleton } from "@/app/_components/Global/Skeleton";

const CARD = "rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6";

/*
 * The panel while the settings load, in the same boxes and breakpoints as the
 * loaded one: status box, environment tabs, method choice, registration box,
 * connection card with four rows, users card, test card and the switch.
 */
export function KurumsalSkeleton() {
  return (
    <div role="status" aria-label="Kurumsal giriş ayarları yükleniyor" className="flex flex-col gap-4 sm:gap-6">
      <div className={CARD}>
        <Skeleton shape="text" className="h-4 w-1/2" />
        <Skeleton shape="text" className="mt-2 h-3 w-full sm:w-3/4" />
      </div>
      <div className={CARD}>
        <Skeleton shape="text" className="h-4 w-20" />
        <Skeleton shape="text" className="my-2 h-3 w-full sm:w-2/3" />
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((tab) => (
            <Skeleton key={tab} className="h-16 w-full" />
          ))}
        </div>
      </div>
      <div className={CARD}>
        <Skeleton shape="text" className="h-4 w-24" />
        <div className="mt-3 flex flex-col gap-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
      <div className={CARD}>
        <Skeleton shape="text" className="h-4 w-2/3" />
        <Skeleton shape="text" className="my-2 h-3 w-full sm:w-3/4" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="mt-3 h-24 w-full" />
      </div>
      <div className={CARD}>
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex flex-col gap-3 border-t border-slate-200 py-4 first:border-t-0 first:pt-0 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <Skeleton shape="text" className="h-4 w-40" />
              <Skeleton shape="text" className="h-4 w-24" />
            </div>
            <Skeleton shape="text" className="h-3 w-full sm:w-2/3" />
            <div className="flex flex-col gap-2 sm:flex-row">
              <Skeleton className="h-11 w-full sm:flex-1" />
              <Skeleton className="h-11 w-full sm:w-24" />
            </div>
          </div>
        ))}
      </div>
      <div className={CARD}>
        <Skeleton shape="text" className="h-4 w-32" />
        <div className="mt-3 flex flex-col gap-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
        <Skeleton className="mt-3 h-11 w-full" />
      </div>
      <div className={CARD}>
        <Skeleton shape="text" className="h-4 w-32" />
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Skeleton className="h-11 w-full sm:flex-1" />
          <Skeleton className="h-11 w-full sm:w-32" />
        </div>
      </div>
      <div className={CARD}>
        <div className="flex items-center justify-between gap-3">
          <Skeleton shape="text" className="h-4 w-40" />
          <Skeleton className="h-11 w-16" />
        </div>
        <Skeleton shape="text" className="mt-3 h-3 w-full sm:w-2/3" />
      </div>
    </div>
  );
}
