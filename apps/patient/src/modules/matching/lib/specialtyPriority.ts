import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { intakeOptionLabel } from "../../intake/lib/intakeOptionLabels";
import { normalizeMatchText, tokensInclude } from "./normalizeMatchText";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

function pieces(raw: string | undefined): string[] {
  return (raw ?? "")
    .split("\n")
    .map((piece) => piece.trim())
    .filter(Boolean)
    .map((piece) => (piece.includes(": ") ? piece.slice(0, piece.indexOf(": ")) : piece));
}

const EXTRA_SPECIALTIES_ES = [
  "Adicciones",
  "Alimentación",
  "Autoestima",
  "Crianza",
  "Depresión",
  "Duelo",
  "Identidad y género",
  "Mindfulness y relajación",
  "Sueño y descanso",
  "Trauma",
  "Vínculos y pareja"
];

export type SpecialtyPriorityOption = {
  value: string;
  label: string;
  fromIntake: boolean;
};

/** Especialidades del intake + otras del mock (para menú Ordenar). */
export function specialtyPriorityOptions(
  answers: Record<string, string>,
  language: AppLanguage
): SpecialtyPriorityOption[] {
  const fromIntake = [
    ...pieces(answers.mainReason),
    ...pieces(answers.therapyGoal),
    ...pieces(answers.emotionalState)
  ]
    .map((piece) => piece.trim())
    .filter(Boolean)
    .filter((piece, index, all) => all.findIndex((item) => normalizeMatchText(item) === normalizeMatchText(piece)) === index)
    .slice(0, 6)
    .map((piece) => ({
      value: piece,
      label: intakeOptionLabel(language, piece),
      fromIntake: true
    }));

  const intakeKeys = new Set(fromIntake.map((item) => normalizeMatchText(item.value)));
  const extras = EXTRA_SPECIALTIES_ES.filter((item) => !intakeKeys.has(normalizeMatchText(item))).map((item) => ({
    value: item,
    label: t(language, { es: item, en: item, pt: item }),
    fromIntake: false
  }));

  return [...fromIntake, ...extras];
}

export function professionalMatchesSpecialty(
  specialty: string,
  professional: {
    specialization: string | null;
    focusPrimary: string | null;
    focusAreas?: string[];
    matchedTopics?: string[];
    therapeuticApproach: string | null;
  }
): boolean {
  const pool = [
    professional.specialization ?? "",
    professional.focusPrimary ?? "",
    professional.therapeuticApproach ?? "",
    ...(professional.focusAreas ?? []),
    ...(professional.matchedTopics ?? [])
  ].filter(Boolean);
  return tokensInclude(pool, specialty);
}

export function partitionBySpecialtyPriority<T>(
  items: T[],
  specialty: string | null,
  match: (item: T) => boolean
): { priority: T[]; rest: T[] } {
  if (!specialty) {
    return { priority: items, rest: [] };
  }
  const priority: T[] = [];
  const rest: T[] = [];
  for (const item of items) {
    if (match(item)) priority.push(item);
    else rest.push(item);
  }
  return { priority, rest };
}
