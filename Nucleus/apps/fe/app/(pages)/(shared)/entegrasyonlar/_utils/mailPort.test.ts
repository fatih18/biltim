import { describe, expect, it } from "bun:test";
import { mailPortProblem } from "./mailPort";
import { mailProviderDef } from "./mailProviders";

describe("mailPortProblem", () => {
  it("accepts a port and an empty box", () => {
    for (const value of ["", "  ", "25", "587", " 465 ", "65535"]) expect(mailPortProblem(value)).toBeNull();
  });

  it("refuses what is no port", () => {
    for (const value of ["abc", "0", "65536", "-1", "58.7", "587a", "1e3"]) expect(mailPortProblem(value)).toContain("Port");
  });

  it("is wired to the SMTP port field", () => {
    expect(mailProviderDef("smtp").fields.find((field) => field.key === "port")?.problem).toBe(mailPortProblem);
  });
});
