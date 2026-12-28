import { ImageIcon, X } from 'lucide-react'
import type React from 'react'

type PhotoTileProps = { url: string | null; name: string; isNew?: boolean; disabled: boolean; onRemove: () => void }

/** One photo of the list, with the button that takes it out. */
export function PhotoTile({ url, name, isNew = false, disabled, onRemove }: PhotoTileProps): React.JSX.Element {
  return (
    <li className="relative overflow-hidden rounded-lg border border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
      {url ? (
        // biome-ignore lint/performance/noImgElement: a stored photo or a local preview, both already sized by the grid
        <img src={url} alt={name} className="aspect-square w-full object-cover" />
      ) : (
        <span className="flex aspect-square w-full items-center justify-center text-slate-500 dark:text-slate-400">
          <ImageIcon className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
      {isNew && (
        <span className="absolute bottom-1 left-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[11px] font-semibold text-white dark:bg-emerald-500 dark:text-slate-950">
          Yeni
        </span>
      )}
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`${name} fotoğrafını kaldır`}
        className="absolute top-0 right-0 inline-flex h-11 w-11 items-center justify-center disabled:opacity-50"
      >
        <span className="rounded-full bg-white p-1 text-rose-700 shadow dark:bg-slate-900 dark:text-rose-300">
          <X className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>
    </li>
  )
}
