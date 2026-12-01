import { describe, expect, it } from "bun:test";
import type { Question, Step } from "../constants";
import { answerPhotoUrl, answerPhotoUrls } from "./answerPhoto";
import { buildAuditRecord, type RecordableAnswer } from "./auditRecord";
import type { UploadedPhotos } from "./photoFirst";

type Up = { fileId?: string | null; fileUrl?: string | null };

describe("answerPhotoUrl", () => {
  it("takes the first upload's url, else its /cdn path", () => {
    expect(answerPhotoUrl([{ fileId: "f1", fileUrl: "/cdn/f1" }, { fileId: "f2" }])).toBe("/cdn/f1");
    expect(answerPhotoUrl([{ fileId: "f2" }])).toBe("/cdn/f2");
    expect(answerPhotoUrl([{ fileId: "", fileUrl: "  " }, { fileUrl: "/cdn/x" }])).toBe("/cdn/x");
  });

  it("is undefined when no upload names a file, so the answer row carries no empty photo", () => {
    expect(answerPhotoUrl([])).toBeUndefined();
    expect(answerPhotoUrl([{ fileId: null, fileUrl: null }])).toBeUndefined();
  });
});

describe("answerPhotoUrls", () => {
  it("maps each question whose photos went up to the url its answer row stores", () => {
    const byQuestion = new Map<string, UploadedPhotos<Up>>([
      ["S1-Q1", { uploaded: [{ fileId: "f1" }], failed: 0 }],
      ["S1-Q2", { uploaded: [], failed: 1 }],
    ]);
    const urls = answerPhotoUrls(byQuestion, ["S1-Q1", "S1-Q2", "S1-Q3"]);
    expect([...urls]).toEqual([["S1-Q1", "/cdn/f1"]]);
    expect(answerPhotoUrls(undefined, ["S1-Q1"]).size).toBe(0);
  });
});

const steps: Step[] = [{ code: "S1", title: "S1", maxScore: 20, order: 1 }];
const questions: Question[] = ["S1-Q1", "S1-Q2", "S1-Q3"].map((id, i) => ({
  id,
  stepCode: "S1",
  order: i + 1,
  text: id,
  maxScore: 10,
  requireExplanation: false,
  requirePhoto: true,
}));
const ans = (questionId: string, rating: RecordableAnswer["rating"], findingType: string | null = null): RecordableAnswer => ({
  questionId,
  rating,
  explanation: "",
  findingType,
});

describe("auditRecord: the photo on an answer that writes no finding", () => {
  const open = new Set(["S1-Q1"]);
  const record = (needsAnswerPhoto?: (a: RecordableAnswer) => boolean) =>
    buildAuditRecord({
      attendance: { locationHasFieldManager: false, fieldManagerAttended: undefined },
      steps,
      questions,
      answers: {
        "S1-Q1": ans("S1-Q1", "bad"),
        "S1-Q2": ans("S1-Q2", "medium", "dağınık"),
        "S1-Q3": ans("S1-Q3", "good"),
      },
      hasOpenFinding: (id) => open.has(id),
      needsFinding: (a) => !open.has(a.questionId),
      needsAnswerPhoto,
    });

  it("lists the non-good answers that need one and write no finding of their own", () => {
    const r = record((a) => open.has(a.questionId));
    expect(r.answerPhotos.map((a) => a.questionId)).toEqual(["S1-Q1"]);
    expect(r.findings.map((a) => a.questionId)).toEqual(["S1-Q2"]);
  });

  it("lists none without the rule, and never a question that writes a finding", () => {
    expect(record().answerPhotos).toEqual([]);
    expect(record(() => true).answerPhotos.map((a) => a.questionId)).toEqual(["S1-Q1"]);
  });

  it("puts the uploaded photo on the answer row of that question only", () => {
    const rows = record((a) => open.has(a.questionId)).answerRows("2026-12-01T00:00:00.000Z", (id) =>
      id === "S1-Q1" ? "/cdn/f1" : undefined,
    );
    expect(rows.find((r) => r.question_id === "S1-Q1")?.photo_before_url).toBe("/cdn/f1");
    expect(rows.find((r) => r.question_id === "S1-Q2")).not.toHaveProperty("photo_before_url");
    expect(rows.find((r) => r.question_id === "S1-Q3")).not.toHaveProperty("photo_before_url");
  });

  it("answerRows without a photo map is what it was", () => {
    const rows = record().answerRows("2026-12-01T00:00:00.000Z");
    for (const row of rows) expect(row).not.toHaveProperty("photo_before_url");
  });
});
