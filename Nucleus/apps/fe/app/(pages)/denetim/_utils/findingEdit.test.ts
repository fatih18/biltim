import { describe, expect, it } from "bun:test";
import { draftOf, draftProblem, findingEditFailure, findingPatch, retypedDescription, withPatch } from "./findingEdit";

const FINDING = {
  id: "f1",
  finding_type: "Ayıklama eksik",
  description: "Dolapta klasör",
  action_to_take: "Ayıklanacak",
  due_date: "2026-12-05T00:00:00.000Z",
  location_name: "Biltim",
};

describe("finding edit while correcting an audit (Notlar 30.11, Sayfa 7)", () => {
  it("starts from the stored values, the due date as a day", () => {
    expect(draftOf(FINDING)).toEqual({
      findingType: "Ayıklama eksik",
      description: "Dolapta klasör",
      actionToTake: "Ayıklanacak",
      dueDate: "2026-12-05",
    });
  });

  it("sends only what changed, never the place", () => {
    const patch = findingPatch(FINDING, { ...draftOf(FINDING), actionToTake: "Etiketlenecek ", dueDate: "2026-12-10" });
    expect(patch).toEqual({ action_to_take: "Etiketlenecek", due_date: "2026-12-10" });
    expect(findingPatch(FINDING, draftOf(FINDING))).toEqual({});
    expect(withPatch(FINDING, patch).location_name).toBe("Biltim");
  });

  it("an emptied description is cleared, not sent as blank", () => {
    expect(findingPatch(FINDING, { ...draftOf(FINDING), description: "  " })).toEqual({ description: null });
  });

  it("a filled type, action or due date may not be emptied", () => {
    const before = draftOf(FINDING);
    expect(draftProblem(before, before)).toBeNull();
    expect(draftProblem({ ...before, findingType: "" }, before)).toBe("Bulgu tipi seçin.");
    expect(draftProblem({ ...before, actionToTake: " " }, before)).toBe("Alınacak faaliyeti yazın.");
    expect(draftProblem({ ...before, dueDate: "" }, before)).toBe("Termin tarihini girin.");
  });

  it("an older single finding without action or due date can still be corrected", () => {
    const before = draftOf({ id: "f2", finding_type: "Düzen", description: "x", action_to_take: null, due_date: null });
    expect(draftProblem({ ...before, description: "y" }, before)).toBeNull();
  });

  it("a new type rewrites the description's type line, nothing else", () => {
    const single = { id: "f3", finding_type: "Düzen", description: "TEKİL BULGU\nBulgu Tipi: Düzen\nAçıklama: Zemin yağlı" };
    expect(findingPatch(single, { ...draftOf(single), findingType: "Temizlik" })).toEqual({
      finding_type: "Temizlik",
      description: "TEKİL BULGU\nBulgu Tipi: Temizlik\nAçıklama: Zemin yağlı",
    });
    expect(retypedDescription("Açıklama: x", "Temizlik")).toBe("Açıklama: x");
  });

  it("says why the server refused", () => {
    expect(findingEditFailure(403)).toContain("Merkez Ekip");
    expect(findingEditFailure(404)).toContain("silinmiş");
    expect(findingEditFailure(500)).toContain("tekrar deneyin");
  });
});
