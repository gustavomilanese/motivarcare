export function normalizeMatchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function tokensInclude(haystack: string[], needle: string): boolean {
  const target = normalizeMatchText(needle);
  if (!target) return false;
  return haystack.some((token) => {
    const value = normalizeMatchText(token);
    return value === target || value.includes(target) || target.includes(value);
  });
}
