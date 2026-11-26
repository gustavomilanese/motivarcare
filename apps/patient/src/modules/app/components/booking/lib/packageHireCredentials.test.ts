import { describe, expect, it } from "vitest";
import { packageHireSpecialtyPills } from "./packageHireCredentials";

describe("packageHireSpecialtyPills", () => {
  it("splits joined specialties and caps at three", () => {
    expect(
      packageHireSpecialtyPills({
        specialties: ["Ansiedad, Depresión, Desarrollo de vínculos, Terapia de pareja"],
        approach: "Psicodinámica o psicoanalítica"
      })
    ).toEqual(["Ansiedad", "Depresión", "Desarrollo de vínculos"]);
  });

  it("excludes the professional title from pills", () => {
    expect(
      packageHireSpecialtyPills({
        title: "Psicólogo",
        specialties: ["Psicólogo", "Ansiedad", "Soledad"],
        approach: "TCC"
      })
    ).toEqual(["Ansiedad", "Soledad", "TCC"]);
  });
});
