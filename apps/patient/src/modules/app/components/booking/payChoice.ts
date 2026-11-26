export type PayChoice =
  | { kind: "plan"; planId: string }
  | { kind: "individual" }
  | { kind: "discount" };

/** Primera vez / hire: encuentro inicial. Si no, el paquete destacado. */
export function defaultPayChoice(
  plans: Array<{ id: string; credits: number }>,
  featuredId: string | null,
  allowIndividual: boolean,
  options?: { preferInitialMeeting?: boolean }
): PayChoice | null {
  if (options?.preferInitialMeeting && allowIndividual) {
    return { kind: "individual" };
  }
  const featured = featuredId
    ? plans.find((plan) => plan.id === featuredId && plan.credits > 1)
    : undefined;
  if (featured) return { kind: "plan", planId: featured.id };
  const bundle = plans.find((plan) => plan.credits > 1);
  if (bundle) return { kind: "plan", planId: bundle.id };
  if (allowIndividual) return { kind: "individual" };
  const single = plans.find((plan) => plan.credits === 1);
  if (single) return { kind: "plan", planId: single.id };
  return null;
}

export function samePayChoice(left: PayChoice | null, right: PayChoice | null): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  if (left.kind !== right.kind) return false;
  if (left.kind === "plan" && right.kind === "plan") {
    return left.planId === right.planId;
  }
  return true;
}
