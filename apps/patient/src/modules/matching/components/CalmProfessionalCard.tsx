import type { SyntheticEvent } from "react";
import {
  type AppLanguage,
  type DisplayFxRates,
  type LocalizedText,
  type SupportedCurrency,
  textByLanguage
} from "@therapy/i18n-config";
import type { Market } from "@therapy/types";
import type { RankedProfessional } from "../matchingEngine";
import { effectiveSessionListMajorUnits, formatSessionListMajorPrice } from "../lib/sessionListPrice";
import { countryToFlag } from "../utils/countryFlag";
import { professionalPhotoAlt } from "../../app/components/ProfessionalNameStack";
import { professionalAccessibleName } from "../../app/lib/professionalDisplayName";
import { professionalPhotoSrc } from "../../app/services/api";
import { IconEscudo } from "../../home/calm/calmIcons";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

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

function countryName(raw: string | null): string {
  const value = raw?.trim() ?? "";
  if (!value) return "";
  return COUNTRY_NAMES[value.toUpperCase()] ?? value;
}

function initials(name: string): string {
  const parts = name
    .split(/\s+/)
    .filter((token) => !/^(dr|dra|lic|licda|psic|mr|mrs|ms|sr|sra)\.?$/i.test(token));
  return parts
    .slice(0, 2)
    .map((part) => part.slice(0, 1))
    .join("")
    .toUpperCase();
}

/** Tarjeta-pro Ronda 2 (lista matching home). */
export function CalmProfessionalCard(props: {
  item: RankedProfessional;
  bestMatch?: boolean;
  language: AppLanguage;
  patientMarket: Market;
  displayCurrency: SupportedCurrency;
  residencyCountry?: string | null;
  fxRates?: DisplayFxRates;
  onChoose?: () => void;
  onSelect: (professionalId: string) => void;
  onOpenProfile?: (professionalId: string) => void;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
}) {
  const professional = props.item.professional;
  const name = professionalAccessibleName(professional);
  const photoUrl = professional.photoUrl ? professionalPhotoSrc(professional.photoUrl) : "";
  const flag = countryToFlag(professional.birthCountry);
  const country = countryName(professional.birthCountry);
  const rating = professional.ratingAverage ?? 5;
  const filledStars = Math.round(rating);
  const ratingText = rating.toFixed(1).replace(".", props.language === "en" ? "." : ",");
  const priceLabel = formatSessionListMajorPrice(
    props.displayCurrency,
    effectiveSessionListMajorUnits(professional, props.patientMarket),
    props.language,
    props.fxRates,
    props.residencyCountry
  );
  const role = /^(dr|dra|lic|licda)\.?$/i.test((professional.title ?? "").trim())
    ? professional.specialization
    : professional.title || professional.specialization;
  const approach = professional.therapeuticApproach?.trim() ?? "";
  const matched = props.item.matchedTopics.slice(0, 3);
  const extraPills = [professional.focusPrimary, approach]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
    .filter((value) => !matched.some((topic) => topic.toLowerCase() === value.toLowerCase()))
    .slice(0, 2);
  const bio = professional.bio?.trim() ?? "";

  return (
    <article className={`patient-therapist-card patient-therapist-card--calm${props.bestMatch ? " is-best" : ""}`}>
      {props.bestMatch ? (
        <span className="patient-therapist-best">
          {t(props.language, { es: "La que más encaja", en: "Best match", pt: "A que mais encaixa" })}
        </span>
      ) : null}

      <div className="calm-pro-layout">
        {photoUrl ? (
          <img
            className="patient-therapist-avatar"
            src={photoUrl}
            alt={professionalPhotoAlt(professional)}
            onError={props.onImageFallback}
          />
        ) : (
          <span className="calm-pro-initials" aria-hidden="true">
            {initials(name)}
          </span>
        )}

        <div className="calm-pro-info">
          <div className="calm-pro-name-row">
            <h3 className="patient-therapist-name-single">{name}</h3>
            <span className="calm-pro-score">{props.item.score} %</span>
          </div>

          <p className="calm-pro-rating">
            <span className="calm-pro-stars" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((index) => (
                <i key={index} className={index < filledStars ? "is-on" : ""}>
                  ★
                </i>
              ))}
            </span>
            <span className="rating-value">{ratingText}</span>
            {flag || country ? (
              <span className="calm-pro-country">
                {flag} {country}
              </span>
            ) : null}
            <span className="calm-pro-years">
              ·{" "}
              {t(props.language, {
                es: `${professional.yearsExperience} años de experiencia`,
                en: `${professional.yearsExperience} years of experience`,
                pt: `${professional.yearsExperience} anos de experiência`
              })}
            </span>
          </p>

          {role ? <p className="calm-pro-esp">{role}</p> : null}

          {matched.length > 0 || extraPills.length > 0 ? (
            <div className="calm-pro-pills">
              {matched.map((topic) => (
                <span key={topic} className="calm-pro-pill is-match">
                  ✓ {topic}
                </span>
              ))}
              {extraPills.map((pill) => (
                <span key={pill} className="calm-pro-pill">
                  {pill}
                </span>
              ))}
            </div>
          ) : null}

          {bio ? <p className="calm-pro-bio">{bio}</p> : null}

          {professional.stripeVerified ? (
            <p className="calm-pro-cred">
              <IconEscudo size={16} />
              <span>
                {t(props.language, {
                  es: "Matrícula verificada",
                  en: "License verified",
                  pt: "Registro verificado"
                })}
              </span>
            </p>
          ) : null}

          <div className="calm-pro-foot">
            <div className="calm-pro-price">
              <strong>
                {t(props.language, {
                  es: `Encuentro inicial · ${priceLabel}`,
                  en: `Initial meeting · ${priceLabel}`,
                  pt: `Encontro inicial · ${priceLabel}`
                })}
              </strong>
              <span>
                {t(props.language, {
                  es: `${professional.sessionsCount} sesiones`,
                  en: `${professional.sessionsCount} sessions`,
                  pt: `${professional.sessionsCount} sessões`
                })}
              </span>
            </div>
            <div className="patient-therapist-calm-actions">
              <button
                type="button"
                className="patient-therapist-profile-link"
                onClick={() => {
                  props.onSelect(professional.id);
                  props.onOpenProfile?.(professional.id);
                }}
              >
                {t(props.language, {
                  es: "Ver perfil y horarios",
                  en: "View profile and times",
                  pt: "Ver perfil e horários"
                })}
              </button>
              <button
                type="button"
                className="patient-therapist-choose"
                onClick={() => {
                  props.onSelect(professional.id);
                  props.onChoose?.();
                }}
              >
                {t(props.language, { es: "Ver paquetes", en: "View packages", pt: "Ver pacotes" })}
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
