import type { BeforePhotoPatch } from "@/app/_utils/beforePhotoEdit";
import type { FiveSFindingLite } from "./findingTypes";

/*
 * "Düzenle" beside "Sil" while an audit is corrected (Notlar 30.11, satır 30,
 * Sayfa 7: "düzenle ekranında açılan bulgu düzenlenemiyor"). The finding's own
 * text fields are edited in place: type, description, action and due date.
 * The place stays: the field manager's scope reads the finding by its
 * location name. The "before" photos are edited beside these fields
 * (app/_utils/beforePhotoEdit); the "after" photos on the Bulgular screen.
 */

export type FindingDraft = {
  findingType: string;
  description: string;
  actionToTake: string;
  dueDate: string;
};

export type FindingPatch = {
  finding_type?: string;
  description?: string | null;
  action_to_take?: string | null;
  due_date?: string | null;
} & Partial<BeforePhotoPatch>;

export function draftOf(finding: FiveSFindingLite): FindingDraft {
  return {
    findingType: finding.finding_type ?? "",
    description: finding.description ?? "",
    actionToTake: finding.action_to_take ?? "",
    dueDate: (finding.due_date ?? "").slice(0, 10),
  };
}

/**
 * What is wrong with the draft, in the words the form shows; null when it can be saved.
 * A field that was filled may not be emptied; one an older record never had
 * (a single finding without an action or due date) may stay empty, so its type
 * or description can still be corrected.
 */
export function draftProblem(draft: FindingDraft, before: FindingDraft): string | null {
  if (!draft.findingType.trim()) return "Bulgu tipi seçin.";
  if (!draft.actionToTake.trim() && before.actionToTake.trim()) return "Alınacak faaliyeti yazın.";
  const dueMayStayEmpty = !draft.dueDate && !before.dueDate;
  if (!dueMayStayEmpty && !/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate)) return "Termin tarihini girin.";
  return null;
}

/**
 * A single finding's description carries its type as a "Bulgu Tipi: …" line
 * (R74). When the type changes that line follows, so the screen and the Excel
 * never name two types for one finding.
 */
export function retypedDescription(description: string, findingType: string): string {
  return description.replace(/^Bulgu Tipi: .*$/m, `Bulgu Tipi: ${findingType}`);
}

const orNull = (value: string): string | null => (value.trim() ? value.trim() : null);

/** Only the fields that changed; an empty object means nothing to save. */
export function findingPatch(original: FiveSFindingLite, draft: FindingDraft): FindingPatch {
  const before = draftOf(original);
  const patch: FindingPatch = {};
  const type = draft.findingType.trim();
  const typeChanged = type !== before.findingType;
  if (typeChanged) patch.finding_type = type;
  const description = typeChanged ? retypedDescription(draft.description, type) : draft.description;
  if (description.trim() !== before.description.trim()) patch.description = orNull(description);
  if (draft.actionToTake.trim() !== before.actionToTake.trim()) patch.action_to_take = orNull(draft.actionToTake);
  if (draft.dueDate !== before.dueDate) patch.due_date = draft.dueDate || null;
  return patch;
}

export function withPatch(finding: FiveSFindingLite, patch: FindingPatch): FiveSFindingLite {
  return { ...finding, ...patch };
}

/** What a refused save is told; 403 is the server's correction rule (only Merkez Ekip edits a sent audit's findings). */
export function findingEditFailure(code: number): string {
  if (code === 403) return "Bu bulguyu değiştirme yetkiniz yok. Gönderilmiş denetimin bulgularını yalnız Merkez Ekip düzeltir.";
  if (code === 404) return "Bulgu bulunamadı; silinmiş olabilir. Listeyi yenileyin.";
  return "Bulgu kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.";
}
