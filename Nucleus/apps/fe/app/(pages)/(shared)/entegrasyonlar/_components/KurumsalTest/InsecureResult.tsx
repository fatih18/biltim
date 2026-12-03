import { INSECURE_TEXT, insecureKeys } from "../../_utils/kurumsalAddress";
import { KURUMSAL_FIELD_TEXT } from "../../_utils/kurumsalFieldText";
import { NOTE_TONE } from "../../_utils/kurumsalStyle";

/* One warning per address the test found to be plain http outside this machine. */
export function InsecureResult({ names }: { names: string[] }) {
  const keys = insecureKeys(names).filter((key, index, all) => all.indexOf(key) === index);
  if (keys.length === 0) return null;
  return (
    <>
      {keys.map((key) => {
        const known = Object.entries(KURUMSAL_FIELD_TEXT).find(([name]) => name === key);
        return (
          <p key={key} role="status" className={`rounded-md border px-3 py-2 text-xs leading-relaxed ${NOTE_TONE.warn}`}>
            <span className="font-semibold">{known ? known[1].label : key}: </span>
            {INSECURE_TEXT}
          </p>
        );
      })}
    </>
  );
}
