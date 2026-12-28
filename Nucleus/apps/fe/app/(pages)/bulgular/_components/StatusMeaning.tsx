import type React from 'react'

const MEANINGS: ReadonlyArray<{ label: string; text: string; dot: string }> = [
  { label: 'Açık', text: 'bulgu bildirildi, iyileştirmeye henüz başlanmadı.', dot: 'bg-rose-500 dark:bg-rose-400' },
  {
    label: 'Devam ediyor',
    text: 'iyileştirme başladı, iş bitmedi. Elle seçilir.',
    dot: 'bg-amber-500 dark:bg-amber-400',
  },
  {
    label: 'Kapandı',
    text: 'iş bitti, sonrası fotoğrafı yüklendi. Fotoğraf kaydedilince kendiliğinden seçilir.',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
  },
]

/** What the three states of the Durum column mean (Notlar 15.12, satır 46: "Açık ve devam ediyor arasındaki fark nedir?"). */
export function StatusMeaning(): React.JSX.Element {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-xs text-slate-700 lg:grid-cols-3 dark:text-slate-300">
      {MEANINGS.map((item) => (
        <div key={item.label} className="flex items-start gap-2">
          <span className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${item.dot}`} aria-hidden="true" />
          <div>
            <dt className="inline font-semibold">{item.label}: </dt>
            <dd className="inline">{item.text}</dd>
          </div>
        </div>
      ))}
    </dl>
  )
}
