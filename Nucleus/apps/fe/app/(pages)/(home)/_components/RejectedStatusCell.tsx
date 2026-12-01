import { formatRejectedAt } from "@/app/_utils/planReview";

/**
 * What a rejected plan adds to its Durum cell (R30): the way back into the
 * audit and why Merkez Ekip returned it, all in the plan's own row.
 *
 * `onCorrect` is given only to the plan's team and admins (rowActionsFor), so
 * without it the cell holds the reason alone. The reason runs to 500 characters
 * and the cell is narrow, so it sits in a native disclosure: closed it is one
 * line, open it wraps inside the cell. The button is a thumb target on a phone.
 */
export function RejectedStatusCell(props: {
    reason: string | null | undefined;
    rejectedAt: string | null | undefined;
    onCorrect?: () => void;
}) {
    const { reason, rejectedAt, onCorrect } = props;
    const text = (reason ?? "").trim();
    const when = formatRejectedAt(rejectedAt);
    return (
        <div className="flex w-full flex-col items-start gap-1.5 md:items-center">
            {onCorrect ? (
                <button
                    type="button"
                    onClick={onCorrect}
                    className="min-h-11 rounded-md border border-amber-700/60 bg-amber-200 px-3 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:min-h-0 dark:border-amber-600/60 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/60 dark:focus-visible:ring-amber-400"
                    title="Denetimi soru-cevap ekranında düzelt; kaydedince onaya yeniden gönderilir"
                >
                    Düzelt
                </button>
            ) : null}
            <details className="group w-full rounded-md border border-amber-300 bg-amber-50 text-left text-[11px] text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                <summary className="cursor-pointer select-none px-2 py-1 font-semibold marker:text-amber-700 dark:marker:text-amber-300">
                    Düzeltme sebebi
                </summary>
                <div className="border-t border-amber-200 px-2 py-1.5 dark:border-amber-500/30">
                    <p className="whitespace-pre-line break-words">
                        {text || "Sebep okunamadı. Ayrıntı için Merkez Ekip ile görüşün."}
                    </p>
                    {when ? <p className="mt-1 text-amber-700 dark:text-amber-300">Merkez Ekip, {when}</p> : null}
                </div>
            </details>
        </div>
    );
}
