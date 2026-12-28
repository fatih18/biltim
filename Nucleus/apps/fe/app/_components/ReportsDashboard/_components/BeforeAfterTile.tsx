import type { PhotoFinding } from '../_utils/beforeAfterRead'

function Side({ label, tone, src }: { label: string; tone: string; src: string | null }) {
  return (
    <div>
      <div className={`mb-0.5 text-[11px] ${tone}`}>{label}</div>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={label.toLocaleLowerCase('tr-TR')} className="h-24 w-full rounded object-cover" loading="lazy" />
      ) : (
        <div className="h-24 rounded bg-slate-200 dark:bg-slate-800" />
      )}
    </div>
  )
}

export function BeforeAfterTile(props: { finding: PhotoFinding; before: string | null; after: string | null }) {
  const { finding } = props
  return (
    <div className="rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950/40 p-2">
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span className="text-slate-800 dark:text-slate-200 truncate">{finding.location || '-'}</span>
        <span className="text-slate-500 dark:text-slate-400">#{finding.findingNo || '-'}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Side label="Önce" tone="text-rose-700 dark:text-rose-300" src={props.before} />
        <Side label="Sonra" tone="text-emerald-700 dark:text-emerald-300" src={props.after} />
      </div>
      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">{finding.findingType}</div>
    </div>
  )
}
