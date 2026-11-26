import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { resolvePro2SpecialtyPills } from "../../../../home/calm/lib/pro2SpecialtyPills";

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

/** Pastillas del resumen hire / reserve — split, sin título, máx. 3. */
export function packageHireSpecialtyPills(professional: {
  title?: string | null;
  specialties?: string[];
  approach?: string | null;
}): string[] {
  const title = professional.title?.trim().toLowerCase() ?? "";
  return resolvePro2SpecialtyPills({
    specialties: professional.specialties,
    approach: professional.approach,
    limit: 6
  })
    .filter((pill) => pill.toLowerCase() !== title)
    .slice(0, 3);
}
