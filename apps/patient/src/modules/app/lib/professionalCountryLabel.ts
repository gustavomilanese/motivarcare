/** Nombre de país para UI (pin pro2 / matching). Códigos ISO o texto libre. */
const COUNTRY_NAMES: Record<string, string> = {
  AR: "Argentina",
  ARG: "Argentina",
  CO: "Colombia",
  COL: "Colombia",
  MX: "México",
  MEX: "México",
  CL: "Chile",
  CHL: "Chile",
  UY: "Uruguay",
  URY: "Uruguay",
  PE: "Perú",
  PER: "Perú",
  BR: "Brasil",
  BRA: "Brasil",
  ES: "España",
  ESP: "España",
  US: "Estados Unidos",
  USA: "Estados Unidos"
};

export function professionalCountryLabel(raw: string | null | undefined): string {
  const value = raw?.trim() ?? "";
  if (!value) return "";
  return COUNTRY_NAMES[value.toUpperCase()] ?? value;
}
