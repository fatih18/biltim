import type { LogRecord } from '../../_utils/records'
import { Section } from '../Section'

const LEVEL_STYLE: Record<string, string> = {
  error: 'text-rose-700 dark:text-rose-300',
  warn: 'text-amber-700 dark:text-amber-300',
  info: 'text-slate-600 dark:text-slate-400',
  debug: 'text-slate-500 dark:text-slate-500',
}

type Props = {
  logs: LogRecord[]
  levelCounts: Record<string, number>
  level: string
  term: string
  problem: string | null
  onLevel: (level: string) => void
  onTerm: (term: string) => void
}

export function LogSection({ logs, levelCounts, level, term, problem, onLevel, onTerm }: Props) {
  const empty = problem ?? (level || term ? 'Bu filtrelerle kayıt bulunamadı.' : 'Kayıt yok.')
  return (
    <Section title="Sunucu kayıtları" subtitle="Sürecin kendi çıktısı — pod'a girmeden okunabilsin diye.">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
          {Object.entries(levelCounts).map(([name, count]) => (
            <button
              key={name}
              type="button"
              onClick={() => onLevel(level === name ? '' : name)}
              aria-pressed={level === name}
              className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                level === name
                  ? 'border-slate-400 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                  : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
              } ${LEVEL_STYLE[name] ?? 'text-slate-600 dark:text-slate-400'}`}
            >
              {name}: {count}
            </button>
          ))}
          <input
            type="search"
            value={term}
            onChange={(event) => onTerm(event.target.value)}
            placeholder="Kayıtlarda ara…"
            aria-label="Sunucu kayıtlarında ara"
            className="ml-auto w-48 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-none placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          {level || term ? (
            <button
              type="button"
              onClick={() => {
                onLevel('')
                onTerm('')
              }}
              className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Temizle
            </button>
          ) : null}
        </div>
        {logs.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">{empty}</p>
        ) : (
          <ul className="max-h-96 divide-y divide-slate-200 overflow-y-auto font-mono text-xs dark:divide-slate-800">
            {logs.map((log) => (
              <li key={log.key} className="flex gap-3 px-4 py-1.5">
                <span className="shrink-0 text-slate-500 dark:text-slate-500">
                  {log.at ? new Date(Number(log.at) || log.at).toLocaleTimeString('tr-TR') : '—'}
                </span>
                <span className={`w-12 shrink-0 uppercase ${LEVEL_STYLE[log.level] ?? 'text-slate-600 dark:text-slate-400'}`}>
                  {log.level}
                </span>
                <span className="min-w-0 flex-1 break-all text-slate-800 dark:text-slate-200">{log.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  )
}
