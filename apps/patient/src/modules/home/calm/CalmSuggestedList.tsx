import type { SyntheticEvent } from "react";
import {
  type AppLanguage,
  type DisplayFxRates,
  type LocalizedText,
  type SupportedCurrency,
  textByLanguage
} from "@therapy/i18n-config";
import { professionalAccessibleName } from "../../app/lib/professionalDisplayName";
import { professionalPhotoSrc } from "../../app/services/api";
import type { Professional } from "../../app/types";
import { formatSessionListMajorPrice } from "../../matching/lib/sessionListPrice";
import { rankSuggestedProfessionals } from "./calmHomeCase";
import { IconFlecha } from "./calmIcons";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

function ratingLabel(rating: number, language: AppLanguage): string {
  const locale = language === "en" ? "en-US" : language === "pt" ? "pt-BR" : "es-AR";
  return rating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Sugeridos Ronda 2 (`sugeridos2`): mismos datos que la tarjeta del profesional. */
export function CalmSuggestedList(props: {
  language: AppLanguage;
  professionals: Professional[];
  photoMap: Record<string, string>;
  currency: SupportedCurrency;
  fxRates?: DisplayFxRates;
  residencyCountry: string | null;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
  onOpenAll: () => void;
  onPick: (professionalId: string) => void;
}) {
  const suggested = rankSuggestedProfessionals(props.professionals);
  if (suggested.length === 0) return null;

  return (
    <article className="calm-card calm-suggested">
      <header className="calm-suggested-cab">
        <div>
          <h2>{t(props.language, { es: "Sugeridos para vos", en: "Suggested for you", pt: "Sugeridos para você" })}</h2>
          <span>
            {t(props.language, {
              es: "Según tu cuestionario",
              en: "From your questionnaire",
              pt: "Segundo seu questionário"
            })}
          </span>
        </div>
        <button type="button" className="calm-suggested-all" onClick={props.onOpenAll}>
          {t(props.language, { es: "Ver todos", en: "See all", pt: "Ver todos" })}
          <IconFlecha size={14} />
        </button>
      </header>
      <ul>
        {suggested.map((professional) => {
          const pills = [
            ...professional.specialties.map((s) => s.trim()).filter(Boolean).slice(0, 2),
            professional.approach.trim()
          ].filter(Boolean);
          const uniquePills = [...new Set(pills)].slice(0, 3);
          const price =
            professional.sessionPriceUsd && professional.sessionPriceUsd > 0
              ? formatSessionListMajorPrice(
                  props.currency,
                  professional.sessionPriceUsd,
                  props.language,
                  props.fxRates,
                  props.residencyCountry
                )
              : "";
          const rating =
            professional.rating > 0 ? ratingLabel(professional.rating, props.language) : "";
          const meta = [professional.title, rating ? `★ ${rating}` : ""].filter(Boolean).join(" · ");

          return (
            <li key={professional.id}>
              <button type="button" className="calm-sug" onClick={() => props.onPick(professional.id)}>
                <img
                  src={professionalPhotoSrc(props.photoMap[professional.id] ?? null)}
                  alt=""
                  width={52}
                  height={52}
                  onError={props.onImageFallback}
                />
                <span className="calm-sug-info">
                  <span className="calm-sug-top">
                    <b>{professionalAccessibleName(professional)}</b>
                    {professional.compatibility > 0 ? (
                      <span className="calm-suggested-score">
                        {Math.round(professional.compatibility)} %{" "}
                        {t(props.language, { es: "compatible", en: "match", pt: "compatível" })}
                      </span>
                    ) : null}
                  </span>
                  {meta ? <span className="calm-sug-meta">{meta}</span> : null}
                  {uniquePills.length > 0 ? (
                    <span className="calm-sug-pills">
                      {uniquePills.map((pill) => (
                        <span key={pill} className="calm-pro2-chip">
                          {pill}
                        </span>
                      ))}
                    </span>
                  ) : null}
                  {price ? (
                    <span className="calm-sug-precio">
                      {t(props.language, {
                        es: "Encuentro inicial · 50 min · ",
                        en: "Initial meeting · 50 min · ",
                        pt: "Encontro inicial · 50 min · "
                      })}
                      <b>{price}</b>
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
