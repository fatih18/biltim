import { describe, expect, it } from "bun:test";
import type { Question, Step } from "../constants";
import { replayAnswerPhotoDecision, replayAnswerPhotoRefusalText } from "./replayAnswerPhoto";
import { REPLAY_PHOTO_REFUSAL_MARKER } from "./replayPhotoGate";

const steps: Step[] = [{ code: "S1", title: "S1", maxScore: 20, order: 1 }];
const demanding: Question = { id: "S1-Q1", stepCode: "S1", order: 1, text: "Soru", maxScore: 5, requireExplanation: false, requirePhoto: true };
const plain: Question = { ...demanding, requirePhoto: false };

describe("replayAnswerPhotoDecision", () => {
  it("posts the answer once a photo is on the server", () => {
    expect(replayAnswerPhotoDecision({ question: demanding, queuedPhotoIds: ["p1"], skippedPhotoIds: [], uploaded: 1, steps })).toEqual({ action: "create" });
  });

  it("posts it for a question that does not demand a photo, or one the list no longer knows", () => {
    expect(replayAnswerPhotoDecision({ question: plain, queuedPhotoIds: [], skippedPhotoIds: undefined, uploaded: 0, steps })).toEqual({ action: "create" });
    expect(replayAnswerPhotoDecision({ question: undefined, queuedPhotoIds: [], skippedPhotoIds: undefined, uploaded: 0, steps })).toEqual({ action: "create" });
  });

  it("sets the submission aside when no photo reached the server, releasing the skipped ones", () => {
    const decision = replayAnswerPhotoDecision({ question: demanding, queuedPhotoIds: ["p1", "p2"], skippedPhotoIds: ["p2", "x"], uploaded: 0, steps });
    expect(decision.action).toBe("set_aside");
    if (decision.action !== "set_aside") return;
    expect(decision.releasePhotoIds).toEqual(["p2"]);
    expect(decision.reason).toContain(REPLAY_PHOTO_REFUSAL_MARKER);
    expect(decision.reason).toContain("Tekrar dene");
  });

  it("says there is nothing to retry when no photo was queued", () => {
    const text = replayAnswerPhotoRefusalText(demanding, steps, 0);
    expect(text).toContain("hiç fotoğraf eklenmemiş");
    expect(text).toContain("Kuyruktan çıkar");
  });
});
