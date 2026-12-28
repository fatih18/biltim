import React from "react";
import { createPortal } from "react-dom";
import type { TeamInfo } from "../page";

const POPOVER_WIDTH = 288; // w-72

function clamp(n: number, min: number, max: number) {
    return Math.max(min, Math.min(max, n));
}

/**
 * The team leader of a row and, in a popover, the team's members.
 *
 * The popover has its own light and dark colours: a light panel with dark text
 * in the light theme, a dark panel with light text in the dark one. (It used a
 * near-black panel in both themes, so the dark-gray light-theme text vanished.)
 */
export function TeamLeaderWithMembersTooltip({
    teamId,
    teamInfoById,
}: {
    teamId: string;
    teamInfoById: Map<string, TeamInfo>;
}) {
    const info = teamInfoById.get(teamId);
    const leader = info?.leaderName ?? "—";
    const members = info?.memberNames ?? [];

    const [open, setOpen] = React.useState(false);
    const anchorRef = React.useRef<HTMLButtonElement>(null);
    const popRef = React.useRef<HTMLDivElement>(null);
    const [pos, setPos] = React.useState<{ top: number; left: number }>({ top: 0, left: 0 });

    const place = React.useEffectEvent(() => {
        const anchor = anchorRef.current;
        const pop = popRef.current;
        if (!anchor || !pop) return;

        const r = anchor.getBoundingClientRect();
        const height = pop.offsetHeight || 180;

        // Under the anchor, left-aligned, kept inside the screen.
        const left = clamp(r.left, 8, Math.max(8, window.innerWidth - POPOVER_WIDTH - 8));
        let top = r.bottom + 8;
        if (top + height > window.innerHeight - 8) {
            top = clamp(r.top - height - 8, 8, Math.max(8, window.innerHeight - height - 8));
        }
        setPos({ top, left });
    });

    const close = React.useEffectEvent(() => setOpen(false));

    const closeOnOutside = React.useEffectEvent((event: MouseEvent) => {
        const target = event.target;
        if (!(target instanceof Node)) return;
        const inside = anchorRef.current?.contains(target) || popRef.current?.contains(target);
        if (!inside) close();
    });

    React.useEffect(() => {
        document.addEventListener("mousedown", closeOnOutside);
        return () => document.removeEventListener("mousedown", closeOnOutside);
    }, []);

    React.useEffect(() => {
        if (!open) return;
        place();
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, true); // nested scrollers too
        return () => {
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", place, true);
        };
    }, [open]);

    return (
        <>
            <button
                ref={anchorRef}
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-x-2 rounded-md border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950/40 px-2 py-1 text-left text-xs md:min-h-8 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-950/60"
            >
                <span className="max-w-full truncate lg:max-w-[160px]">{leader}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Üyeler</span>
            </button>

            {open
                ? createPortal(
                    <div
                        ref={popRef}
                        role="dialog"
                        aria-label="Ekip üyeleri"
                        className="fixed z-[9999] w-72 max-w-[calc(100vw-1rem)] rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-800 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        style={{ top: pos.top, left: pos.left }}
                    >
                        <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                            Ekip üyeleri
                        </div>

                        {members.length ? (
                            <ul className="mt-2 max-h-40 space-y-1 overflow-auto pr-1 text-slate-800 dark:text-slate-200">
                                {members.map((n, i) => (
                                    <li key={`${n}-${i}`} className="truncate">
                                        • {n}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div className="mt-2 text-slate-600 dark:text-slate-400">Üye bulunamadı.</div>
                        )}

                        <div className="mt-2 text-[11px] text-slate-600 dark:text-slate-400">
                            Kapatmak için dışarı tıkla ya da tekrar tıkla.
                        </div>
                    </div>,
                    document.body
                )
                : null}
        </>
    );
}
