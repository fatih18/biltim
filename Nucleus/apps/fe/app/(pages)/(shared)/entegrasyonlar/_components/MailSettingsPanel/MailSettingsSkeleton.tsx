import { Skeleton } from "@/app/_components/Global/Skeleton";

/*
 * The mail part while the stored values and the mail status load: the state
 * box and the two provider cards, with the loaded panel's boxes and breakpoints.
 */
export function MailSettingsSkeleton() {
  return (
    <div role="status" aria-label="E-posta ayarları yükleniyor" className="flex flex-col gap-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <Skeleton shape="text" className="h-4 w-1/2" />
        <Skeleton shape="text" className="mt-2 h-3 w-full sm:w-3/4" />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {[0, 1].map((card) => (
          <div key={card} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
            <Skeleton className="size-9 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton shape="text" className="h-4 w-2/3" />
              <Skeleton shape="text" className="h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
