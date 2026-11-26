/** Separa especialidades para pastillas pro2 (evita una sola mega-pastilla). */
export function resolvePro2SpecialtyPills(input: {
  specialties?: string[] | null;
  approach?: string | null;
  /** Máximo de pastillas a mostrar (Ronda 2: ~3 visibles). */
  limit?: number;
}): string[] {
  const limit = input.limit ?? 3;
  const tokens: string[] = [];
  for (const raw of input.specialties ?? []) {
    for (const part of raw.split(/[,;|/]+/)) {
      const value = part.trim();
      if (!value) continue;
      if (tokens.some((t) => t.toLowerCase() === value.toLowerCase())) continue;
      tokens.push(value);
    }
  }
  const approach = input.approach?.trim() ?? "";
  if (approach && !tokens.some((t) => t.toLowerCase() === approach.toLowerCase())) {
    tokens.push(approach);
  }
  return tokens.slice(0, limit);
}
