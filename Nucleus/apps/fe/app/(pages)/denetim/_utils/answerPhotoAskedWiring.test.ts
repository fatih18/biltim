import { describe, expect, it } from "bun:test";
import { pageCode, pageSource } from "./pageSource";

/*
 * Wiring guards (page.tsx has no render harness): the detail modal asks for the
 * photo only of an Orta/Kötü answer, the legacy queue record is judged before
 * anything is posted, and a refused answer is named in the notice.
 */

describe("the detail modal's photo requirement", () => {
  it("needs an Orta/Kötü answer that a correction did not leave as saved", () => {
    const at = pageCode.indexOf("const photoRequiredHere =");
    expect(at).toBeGreaterThan(0);
    const rule = pageCode.slice(at, at + 420);
    expect(rule).toContain("notGood(activeAnswer.rating)");
    expect(rule).toContain("!isUnchangedStoredAnswer(activeQuestion.id, activeAnswer.rating)");
    expect(rule).toContain("answerPhotoAsked(activeQuestion.id, activeAnswer)");
  });
});

describe("a record queued before answers carried their photo", () => {
  it("is judged at the start of the replay of the record, before the audit is posted", () => {
    const gaps = pageCode.indexOf("legacyAnswerPhotoGaps({");
    const create = pageCode.indexOf("// 1) create audit");
    const sourceCreate = pageSource.indexOf("// 1) create audit");
    expect(gaps).toBeGreaterThan(0);
    expect(sourceCreate).toBeGreaterThan(pageSource.indexOf("legacyAnswerPhotoGaps({"));
    expect(create).toBe(-1); // comments are stripped; the order was proved on the source above
    const code = pageCode.slice(gaps, gaps + 600);
    expect(code).toContain("answerPhotoQuestionIds: s.answerPhotoQuestionIds");
    expect(code).toContain("throw apiCallError(legacyAnswerPhotoRefusalText(legacyGaps, steps), 422)");
  });
});

describe("the refused-answer notice names the question", () => {
  it("the replay and the online save build it from the question labels", () => {
    expect(pageCode).toContain("answersRefusedLabels.push(refusedAnswerLabel(row.question_id, questionsRef.current, steps))");
    expect(pageCode).toContain("toast.error(refusedAnswersNotice(answersRefusedLabels))");
    expect(pageCode).toContain("toast.error(refusedAnswersNotice(failedLabels))");
  });
});
