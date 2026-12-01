import { describe, expect, it } from "bun:test";
import type { Question, Step } from "../constants";
import { refusedAnswerLabel, refusedAnswersNotice } from "./refusedAnswers";

const steps: Step[] = [{ code: "S1", title: "S1", maxScore: 20, order: 1 }];
const q: Question = { id: "S1-Q2", stepCode: "S1", order: 2, text: "Alan düzenli mi", maxScore: 5, requireExplanation: false };

describe("refusedAnswersNotice", () => {
  it("names the question by number and start of text", () => {
    const label = refusedAnswerLabel("S1-Q2", [q], steps);
    expect(label).toBe("1.2 · Alan düzenli mi");
    const text = refusedAnswersNotice([label]);
    expect(text).toContain("1 soru yanıtı kaydedilemedi: 1.2 · Alan düzenli mi.");
    expect(text).toContain("Denetim kaydedildi");
  });

  it("falls back to the id for an unknown question and counts every refusal", () => {
    expect(refusedAnswerLabel("zzz", [q], steps)).toBe("zzz");
    expect(refusedAnswersNotice(["a", "b"])).toContain("2 soru yanıtı kaydedilemedi: a; b.");
  });
});
