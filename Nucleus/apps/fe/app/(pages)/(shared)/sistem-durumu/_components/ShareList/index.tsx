import { kisaYol, type Pay } from '../../_utils/traffic'

/** A ranked list where the bar IS the share, so the eye sorts before the mind. */
export function ShareList({ satirlar, bosMesaj }: { satirlar: Pay[]; bosMesaj: string }) {
  if (satirlar.length === 0) {
    return <p className="text-xs text-slate-600 dark:text-slate-400">{bosMesaj}</p>
  }
  const enBuyuk = Math.max(...satirlar.map((r) => r.oran), 1)
  return (
    <ul className="space-y-2">
      {satirlar.map((r) => (
        <li key={r.ad} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="truncate font-medium text-slate-800 dark:text-slate-200" title={r.ad}>
              {kisaYol(r.ad)}
            </span>
            <span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-400">
              {r.adet}
              <span className="ml-1 text-slate-500 dark:text-slate-400">%{r.oran.toFixed(1)}</span>
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-500"
              /* Ölçek en büyüğe göre: hepsi mutlak yüzdeyle çizilseydi
                 yirmi ucun dağıldığı bir kurulumda bütün çubuklar
                 birbirinden ayırt edilemeyecek kadar kısa kalırdı. */
              style={{ width: `${Math.max((r.oran / enBuyuk) * 100, 2)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
