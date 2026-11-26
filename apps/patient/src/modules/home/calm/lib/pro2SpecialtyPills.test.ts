import { describe, expect, it } from "vitest";
import { resolvePro2SpecialtyPills } from "./pro2SpecialtyPills";

describe("resolvePro2SpecialtyPills", () => {
  it("splits a comma-joined specialty into separate pills", () => {
    expect(
      resolvePro2SpecialtyPills({
        specialties: ["Ansiedad, Depresión, Desarrollo de vínculos, Terapia de pareja, Soledad"]
      })
    ).toEqual(["Ansiedad", "Depresión", "Desarrollo de vínculos"]);
  });

  it("dedupes and appends approach within the limit", () => {
    expect(
      resolvePro2SpecialtyPills({
        specialties: ["Ansiedad", "Ansiedad"],
        approach: "TCC",
        limit: 3
      })
    ).toEqual(["Ansiedad", "TCC"]);
  });

  it("excludes the profession title from pills", () => {
    expect(
      resolvePro2SpecialtyPills({
        specialties: ["Psicólogo", "Ansiedad"],
        approach: "TCC",
        excludeTitle: "Psicólogo",
        limit: 3
      })
    ).toEqual(["Ansiedad", "TCC"]);
  });
});

