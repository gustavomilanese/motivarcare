import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Línea de credenciales del resumen (título · matrícula · años). */
export function packageHireCredentialsLine(
  professional: {
    title?: string | null;
    verified?: boolean;
    yearsExperience?: number | null;
  },
  language: AppLanguage
): string {
  const parts: string[] = [];
  const title = professional.title?.trim() ?? "";
  if (title) parts.push(title);
  if (professional.verified) {
    parts.push(
      t(language, {
        es: "Matrícula verificada",
        en: "License verified",
        pt: "Registro verificado"
      })
    );
  }
  const years = professional.yearsExperience ?? 0;
  if (years > 0) {
    parts.push(
      t(language, {
        es: `${years} años de experiencia`,
        en: `${years} years of experience`,
        pt: `${years} anos de experiência`
      })
    );
  }
  return parts.join(" · ");
}

export function packageHireSpecialtyPills(professional: {
  specialties?: string[];
  approach?: string | null;
}): string[] {
  const fromSpecs = (professional.specialties ?? []).map((s) => s.trim()).filter(Boolean);
  const approach = professional.approach?.trim() ?? "";
  const pills = [...fromSpecs];
  if (approach && !pills.some((p) => p.toLowerCase() === approach.toLowerCase())) {
    pills.push(approach);
  }
  return pills.slice(0, 4);
}
