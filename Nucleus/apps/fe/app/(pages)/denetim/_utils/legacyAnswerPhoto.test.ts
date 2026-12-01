import { describe, expect, it } from "bun:test";
import type { Question, Step } from "../constants";
import { legacyAnswerPhotoGaps, legacyAnswerPhotoRefusalText, type LegacyAnswerRow } from "./legacyAnswerPhoto";

const steps: Step[] = [{ code: "S1", title: "S1", maxScore: 20, order: 1 }];
const q1: Question = { id: "S1-Q1", stepCode: "S1", order: 1, text: "Birinci soru", maxScore: 5, requireExplanation: false, requirePhoto: true };
const q2: Question = { ...q1, id: "S1-Q2", order: 2, text: "İkinci soru" };
const plain: Question = { ...q1, id: "S1-Q3", order: 3, requirePhoto: false };
const questions = [q1, q2, plain];
const row = (id: string, over: Partial<LegacyAnswerRow> = {}): LegacyAnswerRow => ({
  question_id: id,
  rating: "bad",
  finding_type: undefined,
  has_open_finding: true,
  ...over,
});
const base = { answerPhotoQuestionIds: undefined, syncedQuestionIds: undefined, questions };

describe("legacyAnswerPhotoGaps", () => {
  it("finds Orta/Kötü answers with an open finding on photo-demanding questions", () => {
    const gaps = legacyAnswerPhotoGaps({ ...base, rows: [row("S1-Q1"), row("S1-Q2", { rating: "medium" })] });
    expect(gaps.map((q) => q.id)).toEqual(["S1-Q1", "S1-Q2"]);
  });

  it("ignores good answers, answers that write their own finding, questions without the rule and unknown ones", () => {
    const rows = [
      row("S1-Q1", { rating: "good", has_open_finding: false }),
      row("S1-Q2", { finding_type: "x" }),
      row("S1-Q3"),
      row("nope"),
    ];
    expect(legacyAnswerPhotoGaps({ ...base, rows })).toEqual([]);
  });

  it("ignores an open-finding flag that is off", () => {
    expect(legacyAnswerPhotoGaps({ ...base, rows: [row("S1-Q1", { has_open_finding: false })] })).toEqual([]);
  });

  it("does not judge a record that names its photo questions, even an empty list", () => {
    expect(legacyAnswerPhotoGaps({ ...base, answerPhotoQuestionIds: [], rows: [row("S1-Q1")] })).toEqual([]);
  });

  it("skips answers already on the server", () => {
    const gaps = legacyAnswerPhotoGaps({ ...base, syncedQuestionIds: ["S1-Q1"], rows: [row("S1-Q1"), row("S1-Q2")] });
    expect(gaps.map((q) => q.id)).toEqual(["S1-Q2"]);
  });

  it("handles a record with no answers", () => {
    expect(legacyAnswerPhotoGaps({ ...base, rows: undefined })).toEqual([]);
  });
});

describe("legacyAnswerPhotoRefusalText", () => {
  it("names the question numbers and starts of text, and says what to do", () => {
    const one = legacyAnswerPhotoRefusalText([q1], steps);
    expect(one).toContain("1.1 numaralı soruda");
    expect(one).toContain("1.1 · Birinci soru");
    expect(one).toContain("Hiçbir şey gönderilmedi");
    expect(one).toContain("fotoğraf ekleyin");
    const two = legacyAnswerPhotoRefusalText([q1, q2], steps);
    expect(two).toContain("1.1, 1.2 numaralı sorularda");
  });
});
