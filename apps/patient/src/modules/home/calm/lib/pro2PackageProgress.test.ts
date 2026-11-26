import { describe, expect, it } from "vitest";
import { pro2PackageCaption, shouldShowPro2ShareHowGoing } from "./pro2PackageProgress";

describe("shouldShowPro2ShareHowGoing", () => {
  it("hides before 75% used", () => {
    expect(shouldShowPro2ShareHowGoing({ packageSize: 8, available: 7 })).toBe(false);
    expect(shouldShowPro2ShareHowGoing({ packageSize: 4, available: 2 })).toBe(false);
  });

  it("shows at or above 75% used", () => {
    expect(shouldShowPro2ShareHowGoing({ packageSize: 4, available: 1 })).toBe(true);
    expect(shouldShowPro2ShareHowGoing({ packageSize: 8, available: 2 })).toBe(true);
  });
});

describe("pro2PackageCaption", () => {
  it("matches the short mock line", () => {
    expect(
      pro2PackageCaption({
        packageSize: 4,
        available: 2,
        givenName: "Valeria",
        language: "es"
      })
    ).toBe("del paquete de 4 con Valeria");
  });
});
