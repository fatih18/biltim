import { describe, expect, test } from "bun:test";
import { readSsoStatus } from "./ssoStatus";

describe("readSsoStatus", () => {
  test("reads both flags from the plain body", () => {
    expect(readSsoStatus({ microsoft: true, kurumsal: true })).toEqual({ microsoft: true, kurumsal: true });
    expect(readSsoStatus({ microsoft: false, kurumsal: true })).toEqual({ microsoft: false, kurumsal: true });
  });

  test("reads the body wrapped once more as { data }", () => {
    expect(readSsoStatus({ data: { microsoft: true, kurumsal: false } })).toEqual({
      microsoft: true,
      kurumsal: false,
    });
  });

  test("an older backend without kurumsal reads as false", () => {
    expect(readSsoStatus({ microsoft: true })).toEqual({ microsoft: true, kurumsal: false });
  });

  test("anything unreadable is both false", () => {
    const none = { microsoft: false, kurumsal: false };
    expect(readSsoStatus(null)).toEqual(none);
    expect(readSsoStatus(undefined)).toEqual(none);
    expect(readSsoStatus("ok")).toEqual(none);
    expect(readSsoStatus([true])).toEqual(none);
    expect(readSsoStatus({ microsoft: "true", kurumsal: 1 })).toEqual(none);
  });
});
