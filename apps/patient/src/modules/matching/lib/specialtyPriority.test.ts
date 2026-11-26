import { describe, expect, it } from "vitest";
import { partitionBySpecialtyPriority, professionalMatchesSpecialty } from "./specialtyPriority";

describe("professionalMatchesSpecialty", () => {
  it("matches focus areas and topics", () => {
    expect(
      professionalMatchesSpecialty("Ansiedad", {
        specialization: "Psicóloga clínica",
        focusPrimary: "Ansiedad",
        focusAreas: ["Estrés laboral"],
        matchedTopics: ["Ansiedad"],
        therapeuticApproach: "TCC"
      })
    ).toBe(true);
  });

  it("is accent-insensitive", () => {
    expect(
      professionalMatchesSpecialty("Depresion", {
        specialization: null,
        focusPrimary: "Depresión",
        therapeuticApproach: null
      })
    ).toBe(true);
  });
});

describe("partitionBySpecialtyPriority", () => {
  it("keeps non-matches below without removing them", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const { priority, rest } = partitionBySpecialtyPriority(items, "x", (item) => item.id !== "b");
    expect(priority.map((item) => item.id)).toEqual(["a", "c"]);
    expect(rest.map((item) => item.id)).toEqual(["b"]);
  });
});
