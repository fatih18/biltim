"use client";

import React from "react";

export function SegmentedTabs<T extends string>(props: {
    value: T;
    onChange: (v: T) => void;
    items: Array<{ value: T; label: string }>;
}) {
    const { value, onChange, items } = props;

    return (
        <div className="grid grid-cols-2 gap-2 xs:flex xs:flex-wrap">
            {items.map((it) => {
                const active = it.value === value;
                return (
                    <button
                        key={it.value}
                        type="button"
                        onClick={() => onChange(it.value)}
                        className={[
                            "min-h-11 rounded-md px-4 py-2 text-xs font-semibold border md:min-h-9",
                            active
                                ? "bg-sky-500 text-slate-950 border-sky-400"
                                : "bg-slate-50 dark:bg-slate-900/60 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-800 hover:bg-slate-200 hover:dark:bg-slate-800/60",
                        ].join(" ")}
                    >
                        {it.label}
                    </button>
                );
            })}
        </div>
    );
}
