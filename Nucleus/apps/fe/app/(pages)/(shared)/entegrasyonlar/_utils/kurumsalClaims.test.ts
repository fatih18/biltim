import { describe, expect, test } from "bun:test";
import { claimNameProblem, claimsRead, isIdentityNumberClaim, matchDomainProblem, parseRequiredClaims, requiredClaimsProblem } from "./kurumsalClaims";

describe("identity number claim names are refused", () => {
  for (const name of ["turkishCitizenshipNumber", "TCKN", "tckn", "tc kimlik", "TC_Kimlik_No", "http://x/claims/tc-kimlik"]) {
    test(name, () => {
      expect(isIdentityNumberClaim(name)).toBe(true);
      expect(claimNameProblem(name)).toContain("T.C. kimlik numarasını");
    });
  }
  test("ordinary names pass", () => {
    for (const name of ["email", "preferred_username", "upn", "groups", "sub"]) expect(isIdentityNumberClaim(name)).toBe(false);
    expect(claimNameProblem("")).toBeNull();
    expect(claimNameProblem("two words")).toContain("boşluk");
  });
});

describe("requiredClaimsProblem", () => {
  test("empty and well-formed text pass", () => {
    expect(requiredClaimsProblem("")).toBeNull();
    expect(requiredClaimsProblem("groups=5s-kullanicilari\n\n dept = it ")).toBeNull();
  });
  test("a line without = or without a value names the line", () => {
    expect(requiredClaimsProblem("groups")).toContain("groups");
    expect(requiredClaimsProblem("groups=")).toContain("alan=değer");
    expect(requiredClaimsProblem("=x")).toContain("alan=değer");
  });
  test("an identity number claim is refused, in the name or alone on a line", () => {
    expect(requiredClaimsProblem("turkishCitizenshipNumber=1")).toContain("hiçbir zaman");
    expect(requiredClaimsProblem("groups=a\ntckn=1")).toContain("hiçbir zaman");
    expect(requiredClaimsProblem("tckn")).toContain("hiçbir zaman");
  });
  test("parse keeps name and value", () => {
    expect(parseRequiredClaims("a=b=c\r\nd=e")).toEqual([{ name: "a", value: "b=c" }, { name: "d", value: "e" }]);
  });
});

describe("matchDomainProblem", () => {
  test("a bare domain passes, anything else is refused", () => {
    expect(matchDomainProblem("kurum.com.tr")).toBeNull();
    expect(matchDomainProblem("")).toBeNull();
    for (const bad of ["@kurum.com.tr", "https://kurum.com.tr", "kurum", "a b.com"]) expect(matchDomainProblem(bad)).not.toBeNull();
  });
});

describe("claimsRead", () => {
  const base = { nameClaim: "", requiredClaims: "", requireVerifiedEmail: true };
  test("oidc: sub, the match claim and email_verified, defaults to email", () => {
    expect(claimsRead({ ...base, method: "oidc", matchClaim: "" })).toEqual(["sub", "email", "email_verified"]);
  });
  test("oidc with upn, a name claim and required claims, no duplicates", () => {
    expect(claimsRead({ ...base, method: "oidc", matchClaim: "upn", nameClaim: "name", requiredClaims: "groups=a\ngroups=b" })).toEqual(["sub", "upn", "name", "groups"]);
  });
  test("saml: NameID by default", () => {
    expect(claimsRead({ ...base, method: "saml", matchClaim: "", requiredClaims: "dept=x" })).toEqual(["NameID", "dept"]);
  });
});
