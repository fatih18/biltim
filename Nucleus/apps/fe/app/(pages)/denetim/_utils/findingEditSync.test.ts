import { describe, expect, it } from "bun:test";
import {
  activeFindingAfterEdit,
  answersWithEditedFinding,
  FINDINGS_EDITED_BY_CENTER_NOTE,
  showsEditNote,
} from "./findingEditSync";
import type { Rating } from "./scoring";

type Answer = { findingType: string | null; actionToTake?: string | null; dueDate?: string; note?: string };
const answers: Record<string, Answer> = {
  "S1-Q1": { findingType: "dagınık", actionToTake: null, dueDate: "", note: "keep" },
  "S1-Q2": { findingType: null },
};
const stored = (map: Record<string, Rating | null>) => (id: string) => map[id];
const saved = { question_id: "S1-Q1", finding_type: "kirli", action_to_take: "Temizle", due_date: "2026-12-20T00:00:00.000Z" };

describe("answersWithEditedFinding", () => {
  it("shows the saved type, action and due date on the question's answer", () => {
    const next = answersWithEditedFinding(answers, saved, stored({ "S1-Q1": "bad" }));
    expect(next["S1-Q1"]).toEqual({ findingType: "kirli", actionToTake: "Temizle", dueDate: "2026-12-20", note: "keep" });
    expect(next["S1-Q2"]).toBe(answers["S1-Q2"]);
  });

  it("leaves an answer the correction moved down from İyi (its typed new finding) alone", () => {
    expect(answersWithEditedFinding(answers, saved, stored({ "S1-Q1": "good" }))).toBe(answers);
    expect(answersWithEditedFinding(answers, saved, stored({}))).toBe(answers);
  });

  it("changes nothing for a finding of no question or of a question without an answer", () => {
    expect(answersWithEditedFinding(answers, { ...saved, question_id: null }, stored({ "S1-Q1": "bad" }))).toBe(answers);
    expect(answersWithEditedFinding(answers, { ...saved, question_id: "S9-Q9" }, stored({ "S9-Q9": "bad" }))).toBe(answers);
  });

  it("keeps the old type when the edit names none, and empties a cleared action and date", () => {
    const next = answersWithEditedFinding(answers, { question_id: "S1-Q1", finding_type: undefined, action_to_take: null, due_date: null }, stored({ "S1-Q1": "medium" }));
    expect(next["S1-Q1"]).toMatchObject({ findingType: "dagınık", actionToTake: null, dueDate: "" });
  });
});

describe("activeFindingAfterEdit", () => {
  it("updates the open detail window of the same finding only", () => {
    const open = { id: "f1", finding_type: "eski", due_date: "2026-01-01" };
    expect(activeFindingAfterEdit(open, { id: "f1", finding_type: "yeni", due_date: "2026-02-02" })).toEqual({ id: "f1", finding_type: "yeni", due_date: "2026-02-02" });
    expect(activeFindingAfterEdit(open, { id: "f2", finding_type: "x", due_date: "y" })).toBe(open);
    expect(activeFindingAfterEdit(null, open)).toBeNull();
  });
});

describe("the note for those who cannot edit", () => {
  it("shows only while correcting without the right to edit findings", () => {
    expect(showsEditNote(true, false)).toBe(true);
    expect(showsEditNote(true, true)).toBe(false);
    expect(showsEditNote(false, false)).toBe(false);
    expect(FINDINGS_EDITED_BY_CENTER_NOTE).toBe("Bulguları Merkez Ekip düzenler.");
  });
});
