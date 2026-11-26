import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Filtro Ronda 2: preferencias / pareja / enfoque (una sola opción). */
export type MatchingApproachFilter =
  | "preferences"
  | "couple"
  | "psychodynamic"
  | "humanistic"
  | "systemic"
  | "gestalt"
  | "integrative"
  | "act"
  | "dbt"
  | "emdr";

export type MatchingFilterOption = {
  value: MatchingApproachFilter;
  label: string;
  hint?: string;
  section?: "base" | "complement" | "approach";
};

const APPROACH_NEEDLES: Record<Exclude<MatchingApproachFilter, "preferences" | "couple">, string[]> = {
  psychodynamic: ["psicodinam", "psicoanal"],
  humanistic: ["humanist"],
  systemic: ["sistemic", "familiar"],
  gestalt: ["gestalt"],
  integrative: ["integrativ"],
  act: ["aceptacion y compromiso", "acceptance and commitment", "act"],
  dbt: ["dialectico", "dialectical", "dbt"],
  emdr: ["emdr"]
};

export function matchingFilterOptions(language: AppLanguage): MatchingFilterOption[] {
  return [
    {
      value: "preferences",
      section: "base",
      label: t(language, {
        es: "Según tus preferencias",
        en: "Based on your preferences",
        pt: "Segundo suas preferências"
      }),
      hint: t(language, {
        es: "Tiene en cuenta el tipo y enfoque que elegiste",
        en: "Takes into account the type and approach you chose",
        pt: "Leva em conta o tipo e a abordagem que você escolheu"
      })
    },
    {
      value: "couple",
      section: "complement",
      label: t(language, { es: "Terapia de pareja", en: "Couples therapy", pt: "Terapia de casal" })
    },
    {
      value: "psychodynamic",
      section: "approach",
      label: t(language, {
        es: "Psicodinámico o psicoanalítico",
        en: "Psychodynamic or psychoanalytic",
        pt: "Psicodinâmico ou psicanalítico"
      })
    },
    {
      value: "humanistic",
      section: "approach",
      label: t(language, { es: "Humanista", en: "Humanistic", pt: "Humanista" })
    },
    {
      value: "systemic",
      section: "approach",
      label: t(language, {
        es: "Sistémico o familiar",
        en: "Systemic or family",
        pt: "Sistêmico ou familiar"
      })
    },
    {
      value: "gestalt",
      section: "approach",
      label: t(language, { es: "Gestáltico", en: "Gestalt", pt: "Gestalt" })
    },
    {
      value: "integrative",
      section: "approach",
      label: t(language, { es: "Integrativo", en: "Integrative", pt: "Integrativo" })
    },
    {
      value: "act",
      section: "approach",
      label: t(language, {
        es: "Terapia de aceptación y compromiso",
        en: "Acceptance and commitment therapy",
        pt: "Terapia de aceitação e compromisso"
      })
    },
    {
      value: "dbt",
      section: "approach",
      label: t(language, {
        es: "Terapia dialéctico-conductual",
        en: "Dialectical behavior therapy",
        pt: "Terapia dialético-comportamental"
      })
    },
    {
      value: "emdr",
      section: "approach",
      label: t(language, { es: "EMDR", en: "EMDR", pt: "EMDR" })
    }
  ];
}

export function filterLabelFor(
  filter: MatchingApproachFilter,
  language: AppLanguage
): string {
  return matchingFilterOptions(language).find((option) => option.value === filter)?.label
    ?? matchingFilterOptions(language)[0]!.label;
}

export function professionalMatchesApproachFilter(
  filter: MatchingApproachFilter,
  professional: {
    therapeuticApproach: string | null;
    specialization: string | null;
    focusPrimary: string | null;
    focusAreas?: string[];
  }
): boolean {
  if (filter === "preferences") return true;
  const corpus = [
    professional.therapeuticApproach ?? "",
    professional.specialization ?? "",
    professional.focusPrimary ?? "",
    ...(professional.focusAreas ?? [])
  ]
    .join(" ")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

  if (filter === "couple") {
    return /pareja|casal|couple|matrimon/.test(corpus);
  }
  return (APPROACH_NEEDLES[filter] ?? []).some((needle) => corpus.includes(needle));
}
