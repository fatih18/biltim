import { describe, expect, it } from "bun:test";
import { bodyOf, pageCode, pageSource } from "./pageSource";

/*
 * Wiring guard for the photo of an answer that writes no finding (answerPhoto.ts,
 * Notlar 30.11 satır 72). The decisions are proved in answerPhoto.test.ts,
 * replayAnswerPhoto.test.ts and photoRequired.test.ts; this proves on the page
 * source that every save path carries the photo to the answer row.
 */

describe("the question is asked for its photo where it already has an open finding", () => {
  it("answerPhotoAsked is the new-finding rule or an open finding on the question", () => {
    expect(pageCode).toContain("needsFindingDetails(questionId, ans) || openFindingsByQuestion.has(questionId)");
  });

  it("the record lists the answers whose photo goes on the answer row, never those a correction left as saved", () => {
    const at = pageCode.indexOf("needsAnswerPhoto: (ans) =>");
    expect(at).toBeGreaterThan(0);
    const rule = pageCode.slice(at, at + 330);
    expect(rule).toContain("!isUnchangedStoredAnswer(ans.questionId, ans.rating)");
    expect(rule).toContain("requirePhoto === true");
    expect(rule).toContain("openFindingsByQuestion.has(ans.questionId)");
  });

  it("their photos go up before any row, with the new findings' (online and correction)", () => {
    expect(pageCode).toContain("[...auditRecord.findings, ...auditRecord.answerPhotos]");
    expect(bodyOf("submitForm")).toContain("uploadRequiredPhotos(auditPhotoItems, 'audit')");
    expect(bodyOf("submitAuditEdit")).toContain("uploadRequiredPhotos(auditPhotoItems, 'audit')");
  });

  it("the online answer rows and the correction's patch carry photo_before_url", () => {
    expect(bodyOf("finishSentAudit")).toContain("auditRecord.answerRows(answeredAt, (id) => answerPhotoUrlOf.get(id))");
    expect(bodyOf("submitAuditEdit")).toContain("photo_before_url: answerPhotoUrlOf.get(q.id)");
  });

  it("the detail modal keeps the photo field where the other finding fields are hidden", () => {
    expect(pageCode).toContain("answerPhotoAsked(activeQuestion.id, activeAnswer)");
    expect(pageCode).toContain("<div hidden={detailsLocked && !photoRequiredHere}>");
  });
});

describe("the offline queue carries the answer's photos", () => {
  it("the queue stores them under the question and names the questions on the record", () => {
    const body = bodyOf("enqueueAuditAndFindingsFromForm");
    expect(body).toContain("for (const ans of auditRecord.answerPhotos)");
    expect(body).toContain("answerPhotoQuestionIds: auditRecord.answerPhotos.map((a) => a.questionId)");
  });

  it("the replay uploads them and decides before the answer row is posted", () => {
    const from = pageSource.indexOf("2) the per-question answers");
    const to = pageSource.indexOf("// 3) findings");
    expect(from).toBeGreaterThan(0);
    const code = pageSource.slice(from, to);
    const upload = code.indexOf("await uploadQueuedPhotos(s, related)");
    const decision = code.indexOf("replayAnswerPhotoDecision({");
    const post = code.indexOf("await startAsPromise(startAnswer");
    expect(upload).toBeGreaterThan(0);
    expect(decision).toBeGreaterThan(upload);
    expect(post).toBeGreaterThan(decision);
    expect(code).toContain("throw apiCallError(decision.reason, 422)");
    expect(code).toContain("photo_before_url: answerPhoto");
  });
});

describe("the open findings that could not be read are said on the form", () => {
  it("readOpenFindings reports the failure and the form shows the notice, cleared by the next read", () => {
    expect(pageCode).toContain("onFailed?.()");
    expect(pageCode).toContain("setFindingsReadFailed(false)");
    expect(pageCode).toContain("readOpenFindings(loc, () => setFindingsReadFailed(true))");
    expect(pageCode).toContain("<PlanNotice message={findingsReadFailed ? FINDINGS_READ_FAILED_TEXT : null} />");
  });
});

describe("the correction screen's findings", () => {
  it("a member who cannot edit is told who does, in the findings panel", () => {
    expect(pageCode).toContain("showsEditNote(!!editAudit, auditFindings.canDelete)");
    expect(pageCode).toContain("{FINDINGS_EDITED_BY_CENTER_NOTE}");
  });

  it("a saved edit reaches the question's answer and the open detail window, not only the lists", () => {
    const at = pageCode.indexOf("auditFindings.replace(saved)");
    expect(at).toBeGreaterThan(0);
    const saved = pageCode.slice(at, at + 700);
    expect(saved).toContain("setFindings((prev)");
    expect(saved).toContain("answersWithEditedFinding(prev, saved");
    expect(saved).toContain("activeFindingAfterEdit(prev, saved)");
  });
});
