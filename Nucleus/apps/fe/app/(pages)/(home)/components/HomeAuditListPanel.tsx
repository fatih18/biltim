"use client";

import React from "react";
import { ClipboardList } from "lucide-react";
import { EmptyState } from "@/app/_components/Global/EmptyState";
import { PlanListSkeleton } from "../_components/PlanListSkeleton";
import type { TeamInfo, AuditPlanRow, LocInfo, HomeTab, DateEditRule } from "../page";
import { AuditReportButton } from "./AuditReportButton";
import { DateInput } from "@/app/_components/DateInput";
import { ChosenDayConflicts } from "./ChosenDayConflicts";
import type { DayConflictLoader } from "../_hooks/useDayConflicts";
import { isPlanRejected } from "@/app/_utils/planReview";
import { RejectedStatusCell } from "../_components/RejectedStatusCell";
import { MobileCellLabel } from "../_components/MobileCellLabel";
import { StatusPill } from "../_components/StatusPill";
import { PlanRowCells } from "../_components/PlanRowCells";
import { PlanDateCell } from "../_components/PlanDateCell";
import { listByDay } from "../_utils/listByDay";
import { TAB_SORT_DIRECTION } from "../_utils/tabStatus";
import { FOCUS_ROW_CLASS } from "../_utils/homeFocus";
import { useFocusedPlan } from "../_hooks/useFocusedPlan";
import { PlanFocusNote } from "../_components/PlanFocusNote";

type AuditTeamLite = { id: string; name?: string | null; isActive: boolean };

function Badge({ children }: { children: React.ReactNode }) {
    return (
        <span className="inline-flex items-center rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/50 px-2 py-0.5 text-[11px] text-slate-800 dark:text-slate-200">
            {children}
        </span>
    );
}

function SegTabs({
    value,
    onChange,
    items,
}: {
    value: string;
    onChange: (v: string) => void;
    items: { value: string; label: string }[];
}) {
    return (
        <div className="inline-flex flex-wrap rounded-lg border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950/40 p-1">
            {items.map((it) => {
                const active = it.value === value;
                return (
                    <button
                        key={it.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChange(it.value)}
                        className={[
                            "min-h-11 rounded-md px-3 py-1.5 text-xs font-semibold sm:min-h-8",
                            active ? "bg-slate-200 text-slate-950 dark:bg-slate-700 dark:text-slate-50" : "text-slate-700 dark:text-slate-300 hover:bg-white hover:dark:bg-slate-950/50",
                        ].join(" ")}
                    >
                        {it.label}
                    </button>
                );
            })}
        </div>
    );
}

function normalizeDateYYYYMMDD(value: string): string {
    if (!value) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    const yyyy = String(d.getFullYear()).padStart(4, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

export function HomeAuditListPanel(props: {
    plans: AuditPlanRow[];
    locInfoById: Map<string, LocInfo>;
    parentPlanRangeById: Map<string, { start: string; end: string; quarter: string | null; title: string | null }>;
    teams: AuditTeamLite[];
    teamInfoById: Map<string, TeamInfo>;
    loading: boolean;
    onRefresh?: () => void;
    onOpenPlan?: (id: string) => void;
    onStartAudit?: (planId: string) => void;
    /** Whether this person may start this plan's audit (#27). */
    canStartPlan?: (plan: AuditPlanRow) => boolean;
    /** Admins (Merkez Ekip, Super Admin, godmin): approve a sent audit (#28). */
    onApprovePlan?: (plan: AuditPlanRow) => void;
    /** Whether this person is offered Onayla on this plan: an admin, on a sent audit; not Müdür. */
    canApprove?: (plan: AuditPlanRow) => boolean;
    approvingId?: string | null;
    /** Admins (Merkez Ekip, Super Admin, godmin): send a sent audit back to its team with a reason (R30). */
    onRejectPlan?: (plan: AuditPlanRow) => void;
    /** Whether this person is offered Reddet on this plan: an admin, on a sent audit; not Müdür. */
    canReject?: (plan: AuditPlanRow) => boolean;
    /** The plan's team and admins: correct a rejected audit and send it again (R30). */
    onCorrectRejected?: (plan: AuditPlanRow) => void;
    canCorrectRejected?: (plan: AuditPlanRow) => boolean;
    /** Merkez Ekip only: delete the plan row (#19). */
    onDeletePlan?: (plan: AuditPlanRow) => void;
    /** Which rows offer it: a plan with an audit is not Müdür's to delete (_utils/planRemoval). */
    canDeletePlan?: (plan: AuditPlanRow) => boolean;
    /** Edit the carried-out audit on the question screen (#12). */
    onEditCompletedAudit?: (plan: AuditPlanRow) => void;
    /** Correct only the five totals. */
    onEditScores?: (plan: AuditPlanRow) => void;
    /** Field manager only: open the report of a completed audit of their own location (R75). */
    onOpenAuditReport?: (plan: AuditPlanRow) => void;
    canOpenAuditReport?: (plan: AuditPlanRow) => boolean;
    auditReportBusyId?: string | null;
    currentUserId?: string;
    /*
     * The two tabs are two SERVER queries, not one list split here.
     *
     * This panel used to receive every plan (limit 500) and pick the tabs out
     * with .filter(), which means the counts on the tab labels were the counts
     * of what happened to be loaded, not of what exists. The server answers
     * both questions directly — status notIn ['completed'] and status in
     * ['completed'], each with location_id not null — and returns the totals
     * with them.
     */
    tab: HomeTab;
    onTabChange: (tab: HomeTab) => void;
    counts: Record<HomeTab, number | null>;
    /** Denetimin yapıldığı gün, denetim kimliğine göre (onay bekleyen ve tamamlanan sekmeleri). */
    auditDateById?: Record<string, string>;
    dateEditRule: (plan: AuditPlanRow) => DateEditRule;
    onUpdatePlanDate: (planId: string, dateYYYYMMDD: string, newCount: number) => void;
    loadDateConflicts?: DayConflictLoader;
    /** The plan the address names (bell notification), and a counter that changes with each such address. */
    focusPlanId?: string | null;
    focusKey?: number;
    /** Which tab `plans` was loaded for; the list is only searched once it is the tab on screen. */
    listTab?: HomeTab;
}) {
    const {
        auditDateById,
        plans,
        locInfoById,
        parentPlanRangeById,
        teamInfoById,
        loading,
        onRefresh,
        onOpenPlan,
        onStartAudit,
        canStartPlan,
        onApprovePlan,
        canApprove,
        approvingId,
        onRejectPlan,
        canReject,
        onCorrectRejected,
        canCorrectRejected,
        onDeletePlan,
        canDeletePlan,
        onEditCompletedAudit,
        onEditScores,
        onOpenAuditReport,
        canOpenAuditReport,
        auditReportBusyId,
        tab,
        onTabChange,
        counts,
        dateEditRule,
        onUpdatePlanDate,
        loadDateConflicts,
        focusPlanId = null,
        focusKey = 0,
        listTab,
    } = props;



    // edit UI state
    const [editingId, setEditingId] = React.useState<string | null>(null);
    const [editDate, setEditDate] = React.useState<string>("");

    // One row per audit, under the day it was done when that is not the planned day (R43).
    const entries = listByDay(plans, auditDateById ?? {}, TAB_SORT_DIRECTION[tab]);
    const { highlightedId, missing } = useFocusedPlan({
        planId: focusPlanId,
        focusKey,
        ready: !loading && listTab === tab,
        found: entries.some((e) => e.plan.id === focusPlanId),
    });

    const startEdit = (p: AuditPlanRow) => {
        setEditingId(p.id);
        setEditDate(normalizeDateYYYYMMDD(p.planned_date));
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditDate("");
    };

    const saveEdit = (plan: AuditPlanRow) => {
        if (!editingId) return;
        if (!editDate) return;
        // Kaydet on the same date moved nothing; it must not spend one of the
        // two changes either.
        if (editDate === normalizeDateYYYYMMDD(plan.planned_date)) {
            cancelEdit();
            return;
        }
        // A godmin move, or Merkez Ekip correcting a finished audit, does not
        // use up one of the plan's two changes.
        const newCount = (plan.date_change_count ?? 0) + (dateEditRule(plan).spends ? 1 : 0);
        onUpdatePlanDate(editingId, editDate, newCount);
        setEditingId(null);
    };

    return (
        <section className="rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900/40">
            <div className="flex flex-col gap-3 border-b border-slate-300 dark:border-slate-800 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h1 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Denetimler</h1>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">Planlanan / yaklaşan ve tamamlanan denetimler.</div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <SegTabs
                        value={tab}
                        onChange={(v) => {
                            onTabChange(v as HomeTab);
                            cancelEdit();
                        }}
                        items={[
                            {
                                value: "upcoming",
                                label: `Plan / Yaklaşan${counts.upcoming === null ? "" : ` (${counts.upcoming})`}`,
                            },
                            {
                                value: "approval",
                                label: `Onay Bekleyen${counts.approval === null ? "" : ` (${counts.approval})`}`,
                            },
                            {
                                value: "completed",
                                label: `Tamamlanan${counts.completed === null ? "" : ` (${counts.completed})`}`,
                            },
                        ]}
                    />

                    <button
                        className="min-h-11 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-3 py-2 text-xs hover:bg-slate-100 hover:dark:bg-slate-950 disabled:opacity-50 sm:min-h-9"
                        onClick={onRefresh}
                        disabled={!onRefresh || loading}
                    >
                        Yenile
                    </button>
                </div>
            </div>

            <div className="p-4">
                {missing && <PlanFocusNote />}
                <div className="overflow-hidden rounded-lg border border-slate-300 dark:border-slate-800">
                    {/*
                      Six column labels do not fit a phone: measured at 375px they
                      overlapped each other — "Lokasyon" ran into "Müdür". Below
                      `md` a plan is a card of two columns (three from `sm`) whose
                      cells carry their own labels, so the header is a table-only
                      line rather than squeezed.
                    */}
                    <div className="hidden grid-cols-12 bg-slate-50 px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-600 md:grid dark:bg-slate-900/60 dark:text-slate-400">
                        <div className="col-span-2">Tarih</div>
                        <div className="col-span-2">Dönem</div>
                        <div className="col-span-2">Lokasyon</div>
                        <div className="col-span-2">Müdür / Saha Sor.</div>
                        <div className="col-span-2">Ekip / Lider</div>
                        <div className="col-span-2 text-center">Durum</div>
                    </div>

                    {loading ? (
                        <PlanListSkeleton rows={4} />
                    ) : entries.length === 0 ? (
                        <EmptyState
                            icon={ClipboardList}
                            title="Henüz denetim yok"
                            description="Planlanan ve tamamlanan denetimler burada listelenir. Yeni bir denetim planlandığında bu listede görünür."
                        />
                    ) : (
                        entries.map((entry) => {
                            const p = entry.plan;
                            const rule = dateEditRule(p);
                            const isEditing = editingId === p.id;
                            const parentRange = p.parent_plan_id
                                ? parentPlanRangeById.get(p.parent_plan_id)
                                : undefined;
                            const outOfRange = !!(parentRange && editDate &&
                                (editDate < parentRange.start || editDate > parentRange.end));

                            return (
                                <div
                                    key={entry.key}
                                    data-plan-row={p.id}
                                    tabIndex={-1}
                                    className={`grid grid-cols-2 items-start gap-x-3 gap-y-2 border-t border-slate-300 dark:border-slate-800/80 px-3 py-2 outline-none motion-safe:transition-colors motion-safe:duration-500 sm:grid-cols-3 md:grid-cols-12 md:gap-2 ${highlightedId === p.id ? FOCUS_ROW_CLASS : ""}`}
                                >
                                    {/* Tarih; while the date is being edited it takes the whole line of a card */}
                                    <div className={isEditing ? "col-span-2 sm:col-span-3 md:col-span-2" : "col-span-1 md:col-span-2"}>
                                        <MobileCellLabel>Tarih</MobileCellLabel>
                                        {isEditing ? (
                                            <div className="flex flex-col gap-1">
                                                <DateInput
                                                    aria-label="Planlanan tarih"
                                                    value={editDate}
                                                    onChange={(value) => setEditDate(value)}
                                                    className={[
                                                        "date-dark w-full rounded-md border px-3 py-2 text-xs outline-none ring-sky-500/40 focus:ring-2",
                                                        outOfRange
                                                            ? "border-rose-600 bg-rose-50 dark:bg-rose-950/20 focus:border-rose-400"
                                                            : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 focus:border-sky-400",
                                                    ].join(" ")}
                                                />
                                                {parentRange && (
                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                        Aralık: {parentRange.start} – {parentRange.end}
                                                    </p>
                                                )}
                                                {outOfRange && (
                                                    <p className="text-[11px] text-rose-400">
                                                        ⚠ Seçilen tarih ana plan aralığı dışında
                                                    </p>
                                                )}
                                                <ChosenDayConflicts load={loadDateConflicts} planId={p.id} day={editDate} />
                                                <div className="flex gap-1">
                                                    <button
                                                        className="min-h-11 sm:min-h-7 rounded-md border border-emerald-800/60 bg-emerald-100 dark:bg-emerald-950/30 px-3 py-1 text-xs text-emerald-700 dark:text-emerald-200 hover:bg-emerald-950/50 disabled:opacity-50"
                                                        onClick={() => saveEdit(p)}
                                                        disabled={!editDate || outOfRange}
                                                    >
                                                        Kaydet
                                                    </button>
                                                    <button
                                                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-3 py-1 text-xs hover:bg-slate-100 hover:dark:bg-slate-950"
                                                        onClick={cancelEdit}
                                                    >
                                                        İptal
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <PlanDateCell
                                                day={entry.day}
                                                plannedDay={entry.plannedDay}
                                                rule={rule}
                                                onEdit={() => startEdit(p)}
                                            />
                                        )}
                                    </div>

                                    {/* Dönem, Lokasyon, Müdür / Saha Sor., Ekip / Lider */}
                                    <PlanRowCells
                                        parentRange={parentRange}
                                        locInfo={locInfoById.get(p.location_id)}
                                        teamId={p.assigned_team_id}
                                        teamInfoById={teamInfoById}
                                    />

                                    <div className="col-span-1 flex flex-col items-start gap-1 text-left md:col-span-2 md:items-center md:text-center">
                                        <MobileCellLabel>Durum</MobileCellLabel>
                                        <StatusPill status={p.status} />
                                        {isPlanRejected(p.status) && (
                                            <RejectedStatusCell
                                                reason={p.rejection_reason}
                                                rejectedAt={p.rejected_at}
                                                onCorrect={onCorrectRejected && canCorrectRejected?.(p) ? () => onCorrectRejected(p) : undefined}
                                            />
                                        )}
                                        {onStartAudit && tab === "upcoming" && p.status === "planned" && (canStartPlan?.(p) ?? true) && (
                                            <button
                                                type="button"
                                                onClick={() => onStartAudit(p.id)}
                                                className="rounded-md border border-sky-800/60 bg-sky-100 dark:bg-sky-950/30 px-2 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-200 hover:bg-sky-200 hover:dark:bg-sky-950/60"
                                            >
                                                Denetimi Başlat
                                            </button>
                                        )}
                                        {tab === "upcoming" && p.status === "planned" && canStartPlan && !canStartPlan(p) && (
                                            <span className="text-[11px] text-slate-500 dark:text-slate-400" title="Saha sorumlusu olduğunuz lokasyonun denetimini ekipteki diğer denetçiler yapar.">
                                                Saha sorumlususunuz
                                            </span>
                                        )}
                                        {onApprovePlan && canApprove?.(p) && (
                                            <button
                                                type="button"
                                                onClick={() => onApprovePlan(p)}
                                                disabled={approvingId === p.id}
                                                className="rounded-md border border-emerald-800/60 bg-emerald-100 dark:bg-emerald-950/30 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-200 hover:bg-emerald-200 hover:dark:bg-emerald-950/60 disabled:opacity-50"
                                                title="Denetimi onayla; plan Tamamlanan'a geçer"
                                            >
                                                {approvingId === p.id ? "Onaylanıyor…" : "Onayla"}
                                            </button>
                                        )}
                                        {onEditCompletedAudit && (p.status === "completed" || p.status === "pending_approval") && p.audit_id && (
                                            <button
                                                type="button"
                                                onClick={() => onEditCompletedAudit(p)}
                                                className="min-h-11 sm:min-h-7 rounded-md border border-indigo-800/60 bg-indigo-100 dark:bg-indigo-950/30 px-2 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-200 hover:dark:bg-indigo-950/60"
                                                title="Denetimi soru-cevap ekranında düzenle (Merkez Ekip)"
                                            >
                                                Düzenle
                                            </button>
                                        )}
                                        {onRejectPlan && canReject?.(p) && (
                                            <button
                                                type="button"
                                                onClick={() => onRejectPlan(p)}
                                                className="min-h-11 sm:min-h-7 rounded-md border border-rose-300 bg-rose-100 px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-200 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-200 dark:hover:bg-rose-950/60"
                                                title="Denetimi sebebiyle birlikte ekibine düzeltme için geri gönder"
                                            >
                                                Reddet
                                            </button>
                                        )}
                                        {onEditScores && (p.status === "completed" || p.status === "pending_approval") && p.audit_id && (
                                            <button
                                                type="button"
                                                onClick={() => onEditScores(p)}
                                                className="inline-flex min-h-11 min-w-11 items-center text-[11px] text-indigo-700 dark:text-indigo-300 hover:underline sm:min-h-6"
                                                title="Yalnız puanları düzelt"
                                            >
                                                Puanlar
                                            </button>
                                        )}
                                        {onOpenAuditReport && canOpenAuditReport?.(p) && (
                                            <AuditReportButton
                                                busy={auditReportBusyId === p.id}
                                                onOpen={() => onOpenAuditReport(p)}
                                            />
                                        )}
                                        {onDeletePlan && canDeletePlan?.(p) !== false && (
                                            <button
                                                type="button"
                                                onClick={() => onDeletePlan(p)}
                                                className="inline-flex min-h-11 min-w-11 items-center justify-center text-[11px] text-rose-700 dark:text-rose-300 hover:underline sm:min-h-6 sm:min-w-6"
                                                title="Planı sil (Merkez Ekip)"
                                            >
                                                Sil
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* küçük not */}
                <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                    Not: Tarih, planlanmış denetimde ekip lideri ve Müdür tarafından en fazla 2 kez değiştirilebilir; Merkez Ekip, Super Admin ve godmin sınırsız değiştirebilir. Tamamlanmış denetimin tarihini yalnız Merkez Ekip, Super Admin ve godmin düzeltir.
                </div>
            </div>
        </section>
    );
}
