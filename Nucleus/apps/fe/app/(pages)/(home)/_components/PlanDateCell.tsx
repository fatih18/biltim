import type { DateEditRule } from "../page";

/**
 * The Tarih cell of an audit's row while its date is not being edited.
 *
 * One row per audit (R43): the cell shows the day the audit was done, and when
 * that is not the planned day, the planned day as a small note under it
 * ("Plan: ..."). An audit not done yet shows its planned day. The edit link
 * always edits the planned day.
 */
export function PlanDateCell(props: {
    /** The day the row shows: the day the audit was done, else the planned day. */
    day: string;
    /** The planned day, only when the audit was done on another day. */
    plannedDay: string | null;
    rule: DateEditRule;
    onEdit: () => void;
}) {
    const { day, plannedDay, rule, onEdit } = props;
    return (
        <div className="flex flex-col gap-0.5">
            <span className="text-sm text-slate-800 dark:text-slate-200">{day || "-"}</span>
            {plannedDay ? (
                <span className="text-[11px] text-slate-600 dark:text-slate-400">Plan: {plannedDay}</span>
            ) : null}
            {rule.allowed ? (
                <button
                    type="button"
                    onClick={onEdit}
                    className="inline-flex min-h-11 items-center self-start text-left text-[11px] text-sky-700 dark:text-sky-400 hover:underline sm:min-h-6"
                >
                    {rule.remaining === null ? "Tarihi Düzenle" : `Düzenle (${rule.remaining} hak)`}
                </button>
            ) : rule.locked ? (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Tarih kilitli</span>
            ) : null}
        </div>
    );
}
