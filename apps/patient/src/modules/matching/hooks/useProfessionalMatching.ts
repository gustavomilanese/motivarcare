import { useMemo } from "react";
import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import type { Market } from "@therapy/types";
import { filterSlotsByBookingNotice } from "@therapy/types";
import { effectiveSessionListMajorUnits } from "../lib/sessionListPrice";
import {
  type MatchingApproachFilter,
  professionalMatchesApproachFilter
} from "../lib/matchingFilterOptions";
import { normalizeMatchText } from "../lib/normalizeMatchText";
import {
  partitionBySpecialtyPriority,
  professionalMatchesSpecialty
} from "../lib/specialtyPriority";
import type { MatchCardProfessional, SortMode } from "../types";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

export interface RankedProfessionalView {
  professional: MatchCardProfessional;
  score: number;
  reasons: string[];
  matchedTopics: string[];
  suggestedSlots: Array<{
    id: string;
    startsAt: string;
    endsAt: string;
  }>;
}

function sortBookableSlots(slots: Array<{ id: string; startsAt: string; endsAt: string }>) {
  return filterSlotsByBookingNotice(slots);
}

export function useProfessionalMatching(params: {
  professionals: MatchCardProfessional[];
  patientMarket: Market;
  intakeAnswers: Record<string, string>;
  language: AppLanguage;
  search: string;
  specialtyFilter: string;
  approachFilter?: MatchingApproachFilter;
  /** Prioridad de especialidad (solo con sortMode match). No filtra. */
  prioritySpecialty?: string | null;
  sortMode: SortMode;
  isFirstSelectionRequired: boolean;
}) {
  const approachFilter = params.approachFilter ?? "preferences";
  const prioritySpecialty = params.prioritySpecialty?.trim() || null;

  const ranked = useMemo(
    () =>
      params.professionals.map((professional) => ({
        professional,
        score: Math.max(1, Math.min(99, Math.round(professional.matchScore ?? professional.compatibilityBase ?? 50))),
        reasons:
          (professional.matchReasons ?? []).length > 0
            ? (professional.matchReasons ?? [])
            : [
                t(params.language, {
                  es: "Perfil compatible por disponibilidad y perfil clínico.",
                  en: "Compatible profile based on availability and clinical fit.",
                  pt: "Perfil compativel por disponibilidade e perfil clinico."
                })
              ],
        matchedTopics: professional.matchedTopics ?? [],
        suggestedSlots: sortBookableSlots(
          ((professional.suggestedSlots ?? []).length > 0
            ? (professional.suggestedSlots ?? [])
            : professional.slots
          ).slice(0, 12)
        ).slice(0, 6)
      })),
    [params.professionals, params.language]
  );

  const specialties = useMemo(() => {
    const set = new Set<string>();
    ranked.forEach((item) => {
      if (item.professional.specialization) set.add(item.professional.specialization);
      if (item.professional.focusPrimary) set.add(item.professional.focusPrimary);
    });
    return Array.from(set);
  }, [ranked]);

  const languages = useMemo(() => {
    const set = new Set<string>();
    ranked.forEach((item) => {
      item.professional.languages.forEach((language) => set.add(language));
    });
    return Array.from(set);
  }, [ranked]);

  const filtered = useMemo(() => {
    return ranked.filter((item) => {
      const professional = item.professional;
      const normalizedSearch = normalizeMatchText(params.search);
      const specialtyTokens = [professional.specialization, professional.focusPrimary].filter(Boolean) as string[];
      const matchesSearch =
        normalizedSearch.length === 0 ||
        normalizeMatchText(professional.fullName).includes(normalizedSearch) ||
        specialtyTokens.some((value) => normalizeMatchText(value).includes(normalizedSearch)) ||
        item.matchedTopics.some((value) => normalizeMatchText(value).includes(normalizedSearch));

      const matchesSpecialty =
        params.specialtyFilter === "all" ||
        specialtyTokens.some((value) => value === params.specialtyFilter);

      const matchesApproach = professionalMatchesApproachFilter(approachFilter, {
        therapeuticApproach: professional.therapeuticApproach,
        specialization: professional.specialization,
        focusPrimary: professional.focusPrimary,
        focusAreas: professional.focusAreas
      });

      return matchesSearch && matchesSpecialty && matchesApproach;
    });
  }, [approachFilter, params.search, params.specialtyFilter, ranked]);

  const ordered = useMemo(() => {
    const list = [...filtered];
    list.sort((left, right) => sortResults(left, right, params.sortMode, params.patientMarket));
    if (params.sortMode !== "match" || !prioritySpecialty) {
      return { items: list, priorityCount: list.length, hasRest: false };
    }
    const { priority, rest } = partitionBySpecialtyPriority(list, prioritySpecialty, (item) =>
      professionalMatchesSpecialty(prioritySpecialty, {
        specialization: item.professional.specialization,
        focusPrimary: item.professional.focusPrimary,
        focusAreas: item.professional.focusAreas,
        matchedTopics: item.matchedTopics,
        therapeuticApproach: item.professional.therapeuticApproach
      })
    );
    return {
      items: [...priority, ...rest],
      priorityCount: priority.length,
      hasRest: rest.length > 0 && priority.length > 0
    };
  }, [filtered, params.patientMarket, params.sortMode, prioritySpecialty]);

  return {
    ranked,
    specialties,
    languages,
    ordered: ordered.items,
    priorityCount: ordered.priorityCount,
    hasRestBucket: ordered.hasRest
  };
}

function sortResults(
  left: RankedProfessionalView,
  right: RankedProfessionalView,
  sortMode: SortMode,
  patientMarket: Market
): number {
  if (sortMode === "price-asc") {
    const leftPrice = effectiveSessionListMajorUnits(left.professional, patientMarket) ?? Number.MAX_SAFE_INTEGER;
    const rightPrice = effectiveSessionListMajorUnits(right.professional, patientMarket) ?? Number.MAX_SAFE_INTEGER;
    if (leftPrice !== rightPrice) return leftPrice - rightPrice;
  }
  if (sortMode === "price-desc") {
    const leftPrice = effectiveSessionListMajorUnits(left.professional, patientMarket) ?? -1;
    const rightPrice = effectiveSessionListMajorUnits(right.professional, patientMarket) ?? -1;
    if (leftPrice !== rightPrice) return rightPrice - leftPrice;
  }
  if (sortMode === "rating-desc") {
    const leftRating = left.professional.ratingAverage ?? 0;
    const rightRating = right.professional.ratingAverage ?? 0;
    if (leftRating !== rightRating) return rightRating - leftRating;
  }
  if (sortMode === "reviews-desc") {
    const leftReviews = left.professional.reviewsCount ?? 0;
    const rightReviews = right.professional.reviewsCount ?? 0;
    if (leftReviews !== rightReviews) return rightReviews - leftReviews;
  }
  return right.score - left.score;
}
