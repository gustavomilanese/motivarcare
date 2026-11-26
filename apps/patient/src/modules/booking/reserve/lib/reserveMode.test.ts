import { describe, expect, it } from "vitest";
import { resolveReserveMode } from "./reserveMode";

describe("resolveReserveMode", () => {
  it("bloquea reprogramar si no hay anticipación", () => {
    expect(
      resolveReserveMode({
        panelMode: "reschedule",
        creditsRemaining: 2,
        canReschedule: false
      })
    ).toBe("blocked24");
  });

  it("reprograma cuando hay anticipación", () => {
    expect(
      resolveReserveMode({
        panelMode: "reschedule",
        creditsRemaining: 0,
        canReschedule: true
      })
    ).toBe("reschedule");
  });

  it("usa crédito si hay saldo", () => {
    expect(
      resolveReserveMode({
        panelMode: "new",
        creditsRemaining: 1,
        canReschedule: true
      })
    ).toBe("credit");
  });

  it("pide pago si no hay saldo", () => {
    expect(
      resolveReserveMode({
        panelMode: "new",
        creditsRemaining: 0,
        canReschedule: true
      })
    ).toBe("pay");
  });
});
