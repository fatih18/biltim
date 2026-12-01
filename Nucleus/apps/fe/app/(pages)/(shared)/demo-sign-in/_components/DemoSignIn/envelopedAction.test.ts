import { describe, expect, it } from "bun:test";
import { envelopedSignInAction, type UnwrappedSignInAction } from "./envelopedAction";

describe("demo sign-in answer as nucleus's page reads it (Kadraj: the page stayed on the error after a 200)", () => {
  it("puts the unwrapped answer back in its { success, data } envelope", () => {
    const raw: UnwrappedSignInAction = {
      start: (config) => config.onAfterHandle?.(undefined),
    };
    const seen: Array<{ success: boolean; data?: object }> = [];
    envelopedSignInAction(raw).start({ payload: { token: "t" }, onAfterHandle: (answer) => seen.push(answer) });
    expect(seen).toEqual([{ success: true, data: undefined }]);
  });

  it("passes the payload and a refusal through untouched", () => {
    const calls: string[] = [];
    const raw: UnwrappedSignInAction = {
      start: (config) => {
        calls.push(config.payload.token);
        config.onErrorHandle?.({ message: "geçersiz" }, 401);
      },
    };
    const codes: Array<number | null | undefined> = [];
    envelopedSignInAction(raw).start({ payload: { token: "abc" }, onErrorHandle: (_error, code) => codes.push(code) });
    expect(calls).toEqual(["abc"]);
    expect(codes).toEqual([401]);
  });
});
