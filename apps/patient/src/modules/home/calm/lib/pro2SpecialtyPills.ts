/** Separa especialidades para pastillas pro2 (evita una sola mega-pastilla). */
export function resolvePro2SpecialtyPills(input: {
  specialties?: string[] | null;
  approach?: string | null;
  /** Título / profesión: no va en pastillas (queda en credenciales / peq). */
  excludeTitle?: string | null;
  /** Máximo de pastillas a mostrar (Ronda 2: ~3 visibles). */
  limit?: number;
}): string[] {
  const limit = input.limit ?? 3;
  const excluded = (input.excludeTitle ?? "").trim().toLowerCase();
  const tokens: string[] = [];
  for (const raw of input.specialties ?? []) {
    for (const part of raw.split(/[,;|/]+/)) {
      const value = part.trim();
      if (!value) continue;
      if (excluded && value.toLowerCase() === excluded) continue;
      if (tokens.some((t) => t.toLowerCase() === value.toLowerCase())) continue;
      tokens.push(value);
    }
  }
  const approach = input.approach?.trim() ?? "";
  if (
    approach &&
    (!excluded || approach.toLowerCase() !== excluded) &&
    !tokens.some((t) => t.toLowerCase() === approach.toLowerCase())
  ) {
    tokens.push(approach);
  }
  return tokens.slice(0, limit);
}
