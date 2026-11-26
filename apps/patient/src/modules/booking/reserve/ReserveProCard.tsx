import type { SyntheticEvent } from "react";
import { textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";
import { professionalAccessibleName } from "../../app/lib/professionalDisplayName";
import {
  packageHireCredentialsLine,
  packageHireSpecialtyPills
} from "../../app/components/booking/lib/packageHireCredentials";
import { IconEscudo, IconFlecha, IconPin, IconReloj, IconVideo } from "../../home/calm/calmIcons";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

export type ReservePro = {
  fullName: string;
  firstName?: string;
  lastName?: string;
  title?: string;
  rating?: number;
  verified?: boolean;
  yearsExperience?: number;
  specialties?: string[];
  approach?: string;
  countryLabel?: string | null;
  photoUrl?: string | null;
};

/** Tarjeta pro2 + aclaraciones en reserva. */
export function ReserveProCard(props: {
  language: AppLanguage;
  professional: ReservePro;
  compact?: boolean;
  kicker?: "therapist" | "booking";
  onProfile?: () => void;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
}) {
  const name = professionalAccessibleName(props.professional);
  const pills = packageHireSpecialtyPills(props.professional);
  const credentials = packageHireCredentialsLine(props.professional, props.language);
  const rating =
    props.professional.rating && props.professional.rating > 0
      ? props.professional.rating.toFixed(1).replace(".", props.language === "en" ? "." : ",")
      : null;
  const photo = props.professional.photoUrl?.trim() || "";
  const kicker =
    props.kicker === "booking"
      ? t(props.language, { es: "Reservás con", en: "Booking with", pt: "Você reserva com" })
      : t(props.language, { es: "Tu terapeuta", en: "Your therapist", pt: "Seu terapeuta" });

  return (
    <article className={`reserve-pro${props.compact ? " reserve-pro--tel" : ""}`}>
      <div className="reserve-pro-cab">
        {props.onProfile ? (
          <button type="button" className="reserve-pro-perfil" onClick={props.onProfile}>
            {t(props.language, { es: "Ver perfil", en: "View profile", pt: "Ver perfil" })}
            <IconFlecha size={14} />
          </button>
        ) : null}
        {photo ? (
          <img
            className="reserve-pro-avatar"
            src={photo}
            alt=""
            width={props.compact ? 52 : 64}
            height={props.compact ? 52 : 64}
            onError={props.onImageFallback}
          />
        ) : (
          <span className="reserve-pro-avatar reserve-pro-avatar--fallback" aria-hidden="true">
            {name.slice(0, 1)}
          </span>
        )}
        <div>
          <span className="reserve-pro-tenue">{kicker}</span>
          <b>{name}</b>
          <span className="reserve-pro-califica">
            {rating ? (
              <>
                <span className="reserve-pro-estrella" aria-hidden="true">
                  ★
                </span>{" "}
                {rating}
              </>
            ) : null}
            {rating && props.professional.countryLabel ? <span className="reserve-pro-sep">·</span> : null}
            {props.professional.countryLabel ? (
              <span className="reserve-pro-pais">
                <IconPin size={14} />
                {props.professional.countryLabel}
              </span>
            ) : null}
          </span>
        </div>
      </div>
      {pills.length > 0 ? (
        <div className="reserve-pro-pills">
          {pills.map((pill) => (
            <span key={pill} className="reserve-pro-pill">
              {pill}
            </span>
          ))}
        </div>
      ) : null}
      {!props.compact && credentials ? (
        <p className="reserve-pro-credenciales">
          <IconEscudo size={17} />
          {credentials}
        </p>
      ) : null}
      <div className="reserve-pro-aclaraciones">
        <div className="reserve-pro-item">
          <IconVideo size={props.compact ? 16 : 18} />
          <span>
            {props.compact
              ? t(props.language, {
                  es: "Videollamada de 50 min.",
                  en: "50-min video call.",
                  pt: "Videochamada de 50 min."
                })
              : t(props.language, {
                  es: "Videollamada de 50 min. El enlace te llega por mail y queda en Sesiones.",
                  en: "50-min video call. The link arrives by email and stays in Sessions.",
                  pt: "Videochamada de 50 min. O link chega por e-mail e fica em Sessões."
                })}
          </span>
        </div>
        <div className="reserve-pro-item">
          <IconReloj size={props.compact ? 16 : 18} />
          <span>
            {t(props.language, {
              es: "Podés reprogramar sin costo hasta 24 h antes.",
              en: "You can reschedule free of charge up to 24h before.",
              pt: "Você pode reagendar sem custo até 24 h antes."
            })}
          </span>
        </div>
      </div>
    </article>
  );
}
