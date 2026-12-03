import { useId } from "react";

export type ChoiceOption = { value: string; label: string; hint: string };

type Props = {
  legend: string;
  options: ChoiceOption[];
  current: string;
  onPick: (value: string) => void;
  disabled?: boolean;
};

/* A labelled radio group: every option carries one sentence saying when to choose it. */
export function KurumsalChoice({ legend, options, current, onPick, disabled = false }: Props) {
  const name = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-2" disabled={disabled}>
      <legend className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{legend}</legend>
      {options.map((option) => {
        const checked = option.value === current;
        return (
          <label
            key={option.value || "none"}
            className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sky-500 ${checked ? "border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-950/30" : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"}`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={checked}
              onChange={() => onPick(option.value)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-sky-600"
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{option.label}</span>
              <span className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{option.hint}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
