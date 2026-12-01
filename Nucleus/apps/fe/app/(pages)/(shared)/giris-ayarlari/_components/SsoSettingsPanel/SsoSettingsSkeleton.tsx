import { Skeleton } from "@/app/_components/Global/Skeleton";

/*
 * The panel while the slots load: the readiness box and four field rows with
 * the same boxes, paddings and breakpoints as the loaded panel.
 */
export function SsoSettingsSkeleton() {
  return (
    <div role="status" aria-label="Giriş ayarları yükleniyor" className="flex flex-col gap-4 sm:gap-6">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <Skeleton shape="text" className="h-4 w-1/2" />
        <Skeleton shape="text" className="mt-2 h-3 w-full sm:w-3/4" />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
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
    </div>
  );
}
