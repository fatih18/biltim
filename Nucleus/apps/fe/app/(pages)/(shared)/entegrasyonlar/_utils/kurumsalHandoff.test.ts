import { describe, expect, test } from "bun:test";
import { acsUriProblem, addressOfRedirectUri, kurumsalAcsUri, kurumsalPlan, kurumsalRedirectUri, redirectUriProblem } from "./kurumsalHandoff";
import { spMetadataFileName } from "./kurumsalDownload";

describe("kurumsalPlan", () => {
  test("https name builds both addresses", () => {
    expect(kurumsalPlan("5s.firma.com.tr")).toEqual({
      verdict: "ok",
      origin: "https://5s.firma.com.tr",
      redirectUri: "https://5s.firma.com.tr/auth/kurumsal/callback",
      acsUri: "https://5s.firma.com.tr/auth/kurumsal/saml/acs",
      savable: true,
    });
  });
  test("http name and bare IP keep the address as typed, savable with a warning verdict", () => {
    expect(kurumsalPlan("http://5s.firma.local:3000")).toMatchObject({ verdict: "http", savable: true, acsUri: "http://5s.firma.local:3000/auth/kurumsal/saml/acs" });
    const ip = kurumsalPlan("172.26.16.27:3000");
    expect(ip).toMatchObject({ verdict: "http", origin: "http://172.26.16.27:3000" });
    expect(ip.redirectUri).toBe("http://172.26.16.27:3000/auth/kurumsal/callback");
  });
  test("localhost and invalid", () => {
    expect(kurumsalPlan("http://localhost:3000").verdict).toBe("loopback");
    expect(kurumsalPlan("http://").savable).toBe(false);
    expect(kurumsalPlan("")).toMatchObject({ verdict: "invalid", redirectUri: "", acsUri: "" });
  });
});

describe("address builders", () => {
  test("trailing slashes are dropped; the stored address maps back", () => {
    expect(kurumsalRedirectUri("https://a.b//")).toBe("https://a.b/auth/kurumsal/callback");
    expect(kurumsalAcsUri("https://a.b/")).toBe("https://a.b/auth/kurumsal/saml/acs");
    expect(addressOfRedirectUri("https://a.b/auth/kurumsal/saml/acs")).toBe("https://a.b");
  });
  test("the SP metadata file name carries the environment", () => {
    expect(spMetadataFileName("preprod")).toBe("biltim-5s-sp-metadata-preprod.xml");
  });
});

describe("redirect and ACS problems", () => {
  test("each outcome", () => {
    expect(redirectUriProblem("https://a.b/auth/kurumsal/callback")).toBeNull();
    expect(redirectUriProblem("http://a.b/auth/kurumsal/callback")).toBe("http");
    expect(redirectUriProblem("https://a.b/auth/kurumsal/saml/acs")).toBe("wrong_path");
    expect(redirectUriProblem("a.b")).toBe("invalid");
    expect(acsUriProblem("https://a.b/auth/kurumsal/saml/acs")).toBeNull();
    expect(acsUriProblem("http://a.b/auth/kurumsal/saml/acs")).toBe("http");
    expect(acsUriProblem("https://a.b/auth/kurumsal/callback")).toBe("wrong_path");
    expect(acsUriProblem("")).toBe("invalid");
  });
});
