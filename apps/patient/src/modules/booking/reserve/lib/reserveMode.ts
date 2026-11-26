export type ReserveMode = "pay" | "credit" | "reschedule" | "blocked24";

/** Deriva el caso de lámina 8 a partir del panel y el saldo. */
export function resolveReserveMode(params: {
  panelMode: "new" | "reschedule";
  creditsRemaining: number;
  canReschedule: boolean;
  trialRebook?: boolean;
}): ReserveMode {
  if (params.panelMode === "reschedule") {
    return params.canReschedule ? "reschedule" : "blocked24";
  }
  if (params.creditsRemaining > 0 || params.trialRebook) {
    return "credit";
  }
  return "pay";
}
