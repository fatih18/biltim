"use client";
import { containsTr } from "@/app/_utils/textSearch";
import { confirmDialog } from '@/app/_components/Global/ConfirmDialog'

import React from "react";
import { Pencil, Trash2 } from "lucide-react";
import type { LocationEntity, User } from "./types";
import { isNameTaken, normalizeName } from "./utils";
import { Modal } from "./Modal";
import { Input, PrimaryButton, SecondaryButton, Select } from "./ui";

export function LocationsPanel(props: {
    items: LocationEntity[];
    users: User[];
    usersLoading?: boolean;
    onCreate: (data: { name: string; managerUserId?: string | null; fieldManagerUserIds?: string[]; departmentName?: string | null; mapX?: number | null; mapY?: number | null }) => void;
    onUpdate: (id: string, data: { name: string; isActive: boolean; managerUserId?: string | null; fieldManagerUserIds?: string[]; departmentName?: string | null; mapX?: number | null; mapY?: number | null }) => void;
    onDelete: (id: string) => void;
}) {
    const { items, users, usersLoading, onCreate, onUpdate, onDelete } = props;

    const [q, setQ] = React.useState("");
    const [open, setOpen] = React.useState(false);
    const [mode, setMode] = React.useState<"create" | "edit">("create");
    const [editingId, setEditingId] = React.useState<string | null>(null);

    const [name, setName] = React.useState("");
    const [isActive, setIsActive] = React.useState(true);
    const [managerUserId, setManagerUserId] = React.useState<string>("");
    const [departmentName, setDepartmentName] = React.useState("");
    const [mapX, setMapX] = React.useState("");
    const [mapY, setMapY] = React.useState("");
    const [fieldManagerUserIds, setFieldManagerUserIds] = React.useState<string[]>([]);
    const [fmDropdownOpen, setFmDropdownOpen] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const fmDropdownRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (fmDropdownRef.current && !fmDropdownRef.current.contains(e.target as Node)) {
                setFmDropdownOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const filtered = React.useMemo(() => {
        // Türkçe karşılaştırma; ayrıntı için MasterDataPanel'deki not.
        const query = normalizeName(q);
        if (!query.trim()) return items;
        return items.filter((x) => containsTr(normalizeName(x.name), query));
    }, [items, q]);

    const userById = React.useMemo(() => {
        const m = new Map<string, string>();
        for (const u of users) m.set(u.id, u.name);
        return m;
    }, [users]);

    function openCreate() {
        setMode("create");
        setEditingId(null);
        setName("");
        setIsActive(true);
        setManagerUserId("");
        setDepartmentName("");
        setMapX("");
        setMapY("");
        setFieldManagerUserIds([]);
        setFmDropdownOpen(false);
        setError(null);
        setOpen(true);
    }

    function openEdit(it: LocationEntity) {
        setMode("edit");
        setEditingId(it.id);
        setName(it.name);
        setIsActive(it.isActive);
        setManagerUserId(it.managerUserId ?? "");
        setDepartmentName(it.departmentName ?? "");
        setMapX(it.mapX == null ? "" : String(it.mapX));
        setMapY(it.mapY == null ? "" : String(it.mapY));
        setFieldManagerUserIds(it.fieldManagerUserIds ?? []);
        setFmDropdownOpen(false);
        setError(null);
        setOpen(true);
    }

    function toggleFieldManager(userId: string) {
        setFieldManagerUserIds((prev) =>
            prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
        );
    }

    function submit() {
        const n = normalizeName(name);
        if (!n) return setError("İsim zorunlu.");
        const coord = (v: string) => (v.trim() === "" ? null : Number(v));
        const x = coord(mapX);
        const y = coord(mapY);
        if ((x === null) !== (y === null)) return setError("Kroki konumu için iki değeri de girin ya da ikisini de boş bırakın.");
        if ([x, y].some((v) => v !== null && (!Number.isFinite(v) || v < 0 || v > 100)))
            return setError("Kroki konumu 0 ile 100 arasında olmalı.");

        const payload = {
            name: n,
            managerUserId: managerUserId || null,
            fieldManagerUserIds,
            departmentName: departmentName.trim() || null,
            mapX: x === null ? null : Math.round(x),
            mapY: y === null ? null : Math.round(y),
        };

        if (mode === "create") {
            if (isNameTaken(items, n)) return setError("Bu isim zaten var.");
            onCreate(payload);
            setOpen(false);
            return;
        }

        if (mode === "edit" && editingId) {
            if (isNameTaken(items, n, editingId)) return setError("Bu isim zaten var.");
            onUpdate(editingId, { ...payload, isActive });
            setOpen(false);
        }
    }

    return (
        <section className="rounded-xl border border-slate-300 bg-slate-50 lg:col-span-2 xl:col-span-1 dark:border-slate-800 dark:bg-slate-900/80">
            <div className="border-b border-slate-300 dark:border-slate-800 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Lokasyonlar</h2>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Müdür ve saha sorumluları atanabilir.</p>
                    </div>
                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-md bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                    >
                        Yeni Ekle
                    </button>
                </div>

                <div className="mt-3">
                    <Input
                        placeholder="Ara (isim)"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                    />
                </div>
            </div>

            <div className="p-4">
                <div className="overflow-hidden rounded-lg border border-slate-300 dark:border-slate-800">
                    <div className="grid grid-cols-12 bg-slate-50 dark:bg-slate-900/90 px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400">
                        <div className="col-span-3 sm:col-span-4 lg:col-span-3 xl:col-span-4">İsim</div>
                        <div className="col-span-2 sm:col-span-3 lg:col-span-2">Müdür</div>
                        <div className="col-span-3">Saha Sorumlusu</div>
                        <div className="col-span-4 text-center sm:col-span-2 lg:col-span-4 xl:col-span-3">İşlem</div>
                    </div>

                    {filtered.length === 0 ? (
                        <div className="px-3 py-6 text-sm text-slate-600 dark:text-slate-400 text-center">Kayıt yok.</div>
                    ) : (
                        filtered.map((it) => {
                            const nameClass = it.isActive ? "text-emerald-700 dark:text-emerald-300" : "text-rose-300/60 line-through";
                            const managerName = it.managerUserId ? (userById.get(it.managerUserId) ?? it.managerUserId) : "-";
                            const fmNames = (it.fieldManagerUserIds ?? [])
                                .map((id) => userById.get(id) ?? id)
                                .join(", ") || "-";

                            return (
                                <div
                                    key={it.id}
                                    className="grid grid-cols-12 items-center gap-2 border-t border-slate-300 dark:border-slate-800/80 px-3 py-2"
                                >
                                    <div className={`col-span-3 break-words text-sm font-semibold sm:col-span-4 lg:col-span-3 xl:col-span-4 ${nameClass}`} title={it.isActive ? "Aktif" : "Pasif"}>
                                        {it.name}
                                        {!it.isActive && (
                                            <span className="ml-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 no-underline">(Pasif)</span>
                                        )}
                                        {it.departmentName ? (
                                            <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">{it.departmentName}</span>
                                        ) : null}
                                    </div>

                                    <div className="col-span-2 text-xs text-slate-700 dark:text-slate-300 truncate sm:col-span-3 lg:col-span-2" title={managerName}>
                                        {managerName}
                                    </div>

                                    <div className="col-span-3 text-xs text-slate-700 dark:text-slate-300 truncate" title={fmNames}>
                                        {fmNames}
                                    </div>

                                    <div className="col-span-4 flex justify-center gap-0 sm:col-span-2 sm:gap-1 lg:col-span-4 xl:col-span-3">
                                        <button
                                            type="button"
                                            onClick={() => openEdit(it)}
                                            title="Düzenle"
                                            aria-label={`${it.name}: düzenle`}
                                            className="inline-flex h-11 w-9 shrink-0 items-center sm:w-11 md:h-8 md:w-8 justify-center rounded-md bg-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-200 hover:dark:bg-slate-800 hover:text-slate-900 hover:dark:text-slate-100"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                    // Irreversible, and it used to happen on a single click of
                                                    // an icon. The questions panel beside this one already asks.
                                                    void confirmDialog({
                                                        title: 'Kaydı sil',
                                                        message: `"${it.name}" kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
                                                        confirmLabel: 'Sil',
                                                        tone: 'danger',
                                                    }).then((ok) => { if (ok) onDelete(it.id) });
                                                }}
                                            title="Sil"
                                            aria-label={`${it.name}: sil`}
                                            className="inline-flex h-11 w-9 shrink-0 items-center sm:w-11 md:h-8 md:w-8 justify-center rounded-md bg-transparent text-rose-500 hover:bg-rose-100 hover:text-rose-700 dark:text-rose-300/80 hover:dark:bg-rose-500/10 hover:dark:text-rose-200"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="mt-2 flex items-center justify-center gap-4 text-[11px] text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        Aktif
                    </span>
                    <span className="inline-flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-rose-400/70" />
                        Pasif
                    </span>
                </div>
            </div>

            <Modal
                open={open}
                title={mode === "create" ? "Yeni Lokasyon" : "Lokasyonu Düzenle"}
                description="Müdür tekil, saha sorumlusu birden fazla seçilebilir."
                onClose={() => setOpen(false)}
                footer={
                    <>
                        <SecondaryButton onClick={() => setOpen(false)}>Vazgeç</SecondaryButton>
                        <PrimaryButton onClick={submit} disabled={!normalizeName(name)}>
                            Kaydet
                        </PrimaryButton>
                    </>
                }
            >
                <div className="space-y-4 text-xs">
                    <div>
                        <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">İsim <span className="text-rose-400">*</span></label>
                        <Input value={name} onChange={(e) => setName(e.target.value)} />
                    </div>

                    {mode === "edit" ? (
                        <div>
                            <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Aktiflik</label>
                            <Select
                                value={isActive ? "active" : "passive"}
                                onChange={(e) => setIsActive(e.target.value === "active")}
                            >
                                <option value="active">Aktif</option>
                                <option value="passive">Pasif</option>
                            </Select>
                        </div>
                    ) : null}

                    {/*
                      * Raporlardaki "Müdürlük Bazlı Özet" ve Excel'deki Müdürlük
                      * sütunu bu alandan geliyor. Formda yoktu; bu yüzden canlıda
                      * bütün denetimler "Tanımsız" altında toplanıyordu.
                      */}
                    <div>
                        <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Müdürlük</label>
                        <Input
                            value={departmentName}
                            maxLength={255}
                            placeholder="Örn. Üretim Müdürlüğü (opsiyonel)"
                            onChange={(e) => setDepartmentName(e.target.value)}
                        />
                    </div>

                    {/* Raporlardaki "Fabrika Krokisi" ısı haritası bu iki değeri okuyor. */}
                    <div>
                        <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Kroki konumu (%)</label>
                        <div className="grid grid-cols-2 gap-2">
                            <Input
                                type="number"
                                min={0}
                                max={100}
                                inputMode="numeric"
                                placeholder="Soldan (0–100)"
                                value={mapX}
                                onChange={(e) => setMapX(e.target.value)}
                            />
                            <Input
                                type="number"
                                min={0}
                                max={100}
                                inputMode="numeric"
                                placeholder="Üstten (0–100)"
                                value={mapY}
                                onChange={(e) => setMapY(e.target.value)}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Müdür</label>
                        <Select
                            value={managerUserId}
                            onChange={(e) => setManagerUserId(e.target.value)}
                        >
                            <option value="">{usersLoading ? "Yükleniyor..." : "Seçiniz (opsiyonel)"}</option>
                            {users
                                .filter((u) => u.roles?.some((r) => r.name === "Manager"))
                                .map((u) => (
                                    <option key={u.id} value={u.id}>{u.name}</option>
                                ))}
                        </Select>
                    </div>

                    <div ref={fmDropdownRef} className="relative">
                        <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Saha Sorumlusu</label>
                        <button
                            type="button"
                            onClick={() => setFmDropdownOpen((v) => !v)}
                            className="w-full flex items-center justify-between gap-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 px-3 py-2 text-left text-xs text-slate-800 dark:text-slate-200 hover:border-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/60"
                        >
                            <span className="truncate">
                                {usersLoading
                                    ? "Yükleniyor..."
                                    : fieldManagerUserIds.length === 0
                                    ? "Seçiniz (opsiyonel)"
                                    : fieldManagerUserIds
                                        .map((id) => userById.get(id) ?? id)
                                        .join(", ")}
                            </span>
                            <svg className={`h-3 w-3 flex-shrink-0 text-slate-600 dark:text-slate-400 transition-transform ${fmDropdownOpen ?"rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                        </button>

                        {fmDropdownOpen && (
                            <div className="absolute z-50 mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 shadow-xl max-h-48 overflow-y-auto">
                                {users.filter((u) => u.roles?.some((r) => r.name === "Field Manager")).length === 0 ? (
                                    <div className="px-3 py-2 text-xs text-slate-600 dark:text-slate-400">Saha sorumlusu rolünde kullanıcı yok. Kullanıcılar ekranından bu rolü atayın.</div>
                                ) : (
                                    users
                                        .filter((u) => u.roles?.some((r) => r.name === "Field Manager"))
                                        .map((u) => {
                                            const checked = fieldManagerUserIds.includes(u.id);
                                            return (
                                                <button
                                                    key={u.id}
                                                    type="button"
                                                    onClick={() => toggleFieldManager(u.id)}
                                                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-slate-200 hover:dark:bg-slate-700 ${ checked ?"text-emerald-700 dark:text-emerald-300" : "text-slate-800 dark:text-slate-200"
                                                    }`}
                                                >
                                                    <span className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border ${ checked ?"border-emerald-500 bg-emerald-500" : "border-slate-400 dark:border-slate-600 bg-transparent"
                                                    }`}>
                                                        {checked && (
                                                            <svg className="h-2.5 w-2.5 text-slate-900 dark:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                                        )}
                                                    </span>
                                                    {u.name}
                                                </button>
                                            );
                                        })
                                )}
                            </div>
                        )}

                        {fieldManagerUserIds.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                                {fieldManagerUserIds.map((id) => (
                                    <span key={id} className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                                        {userById.get(id) ?? id}
                                        <button type="button" onClick={() => toggleFieldManager(id)} className="text-emerald-400 hover:text-emerald-700 hover:dark:text-emerald-200">×</button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {error ? (
                        <div className="rounded-md border border-rose-500/30 bg-rose-100 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                            {error}
                        </div>
                    ) : null}
                </div>
            </Modal>
        </section>
    );
}
