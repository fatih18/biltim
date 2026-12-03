import { describe, expect, test } from "bun:test";
import { insecureAddress, insecureFieldKey, insecureKeys, issuerProblem, urlProblem } from "./kurumsalAddress";

describe("insecureAddress table", () => {
  const rows: [string, boolean][] = [
    ["https://sso.kurum.com.tr/idp", false],
    ["http://sso.kurum.com.tr/idp", true],
    ["http://10.0.0.5:8080/certs", true],
    ["http://localhost:8080", false],
    ["http://127.0.0.1/idp", false],
    ["http://[::1]:3000", false],
    ["sso.kurum.com.tr", false],
    ["", false],
    ["ftp://x", false],
  ];
  for (const [value, expected] of rows) {
    test(`${value || "(empty)"} -> ${expected}`, () => expect(insecureAddress(value)).toBe(expected));
  }
});

describe("address problems", () => {
  test("issuerProblem: http is not a problem here (the insecure check says it), junk is", () => {
    expect(issuerProblem("https://sso.kurum.com.tr/idp")).toBeNull();
    expect(issuerProblem("http://sso.kurum.com.tr")).toBeNull();
    expect(issuerProblem("sso.kurum.com.tr")).toBe("invalid");
    expect(issuerProblem("")).toBe("invalid");
  });
  test("urlProblem: empty is fine", () => {
    expect(urlProblem("")).toBeNull();
    expect(urlProblem("http://10.0.0.5/certs")).toBeNull();
    expect(urlProblem("certs")).toBe("invalid");
  });
});

describe("server insecure names", () => {
  test("both spellings map to field keys; unknown names are dropped", () => {
    expect(insecureFieldKey("authorization")).toBe("authorizationUrl");
    expect(insecureFieldKey("jwksUrl")).toBe("jwksUrl");
    expect(insecureFieldKey("what")).toBeNull();
    expect(insecureKeys(["issuer", "token", "logout", "x"])).toEqual(["issuer", "tokenUrl", "logoutUrl"]);
  });
});
