import type { SyntheticEvent } from "react";
import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { professionalAccessibleName } from "../../app/lib/professionalDisplayName";
import { professionalPhotoSrc } from "../../app/services/api";
import type { Message, Professional } from "../../app/types";
import { calmGivenName } from "./calmHomeFormat";
import { IconChat, IconEscudo, IconFeedback, IconFlecha, IconPin } from "./calmIcons";
import { calmProRatingLabel, calmProWroteLabel } from "./calmProMessageLabel";
import { SessionCreditsMeter } from "./SessionCreditsMeter";
import { useProfessionalThreadPreview } from "./useProfessionalThreadPreview";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

function credentialsLine(professional: Professional, language: AppLanguage): string {
  const parts: string[] = [];
  const title = professional.title.trim();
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
  if (professional.yearsExperience > 0) {
    parts.push(
      t(language, {
        es: `${professional.yearsExperience} años de experiencia`,
        en: `${professional.yearsExperience} years of experience`,
        pt: `${professional.yearsExperience} anos de experiência`
      })
    );
  }
  return parts.join(" · ");
}

function specialtyPills(professional: Professional): string[] {
  const fromSpecs = professional.specialties.map((s) => s.trim()).filter(Boolean);
  const approach = professional.approach.trim();
  const pills = [...fromSpecs];
  if (approach && !pills.some((p) => p.toLowerCase() === approach.toLowerCase())) {
    pills.push(approach);
  }
  return pills.slice(0, 5);
}

/** Tarjeta derecha Inicio Ronda 2: pro + mensaje + sesiones + CTAs en una sola card. */
export function CalmPro2Card(props: {
  language: AppLanguage;
  timeZone: string;
  now: Date;
  professional: Professional;
  photoUrl: string | null;
  messages: Message[];
  authToken: string | null;
  available: number;
  packageName: string;
  packageSize: number;
  reserved?: number;
  /** País de origen del pro (mock `.pais`); opcional si no hay dato. */
  countryLabel?: string | null;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
  onChat: () => void;
  onProfile: () => void;
  onBuyMore: () => void;
  onShareHowGoing: () => void;
}) {
  const remote = useProfessionalThreadPreview(props.authToken, props.professional.id);
  const source = remote.messages ?? props.messages;
  const latest = [...source]
    .filter((message) => message.professionalId === props.professional.id && message.sender === "professional")
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .at(-1);

  const name = professionalAccessibleName(props.professional);
  const rating =
    props.professional.rating > 0 ? calmProRatingLabel(props.professional.rating, props.language) : "";
  const country = props.countryLabel?.trim() ?? "";
  const given = calmGivenName(props.professional);
  const packageLine = props.packageName.trim();
  const withName =
    packageLine && given && !packageLine.toLowerCase().includes(`con ${given.toLowerCase()}`)
      ? `${packageLine} con ${given}`
      : packageLine ||
        (given
          ? t(props.language, { es: `con ${given}`, en: `with ${given}`, pt: `com ${given}` })
          : "");
  const packSize = props.packageSize > 0 ? props.packageSize : Math.max(props.available, 0);
  const delPaquete = packSize
    ? t(props.language, {
        es: `del paquete de ${packSize}${withName ? ` ${withName}` : ""}`,
        en: `from the pack of ${packSize}${withName ? ` ${withName}` : ""}`,
        pt: `do pacote de ${packSize}${withName ? ` ${withName}` : ""}`
      })
    : withName;
  const credentials = credentialsLine(props.professional, props.language);
  const pills = specialtyPills(props.professional);

  return (
    <article className="calm-card calm-pro2" data-tour="patient-tour-credits">
      <button type="button" className="calm-pro2-profile" onClick={props.onProfile}>
        {t(props.language, { es: "Ver perfil", en: "View profile", pt: "Ver perfil" })}
        <IconFlecha size={14} />
      </button>

      <div className="calm-pro2-cab">
        <img
          className="calm-pro2-avatar"
          src={professionalPhotoSrc(props.photoUrl)}
          alt=""
          width={64}
          height={64}
          onError={props.onImageFallback}
        />
        <div>
          <span className="calm-pro2-label">
            {t(props.language, { es: "Tu terapeuta", en: "Your therapist", pt: "Sua terapeuta" })}
          </span>
          <b>{name}</b>
          {rating || country ? (
            <span className="calm-pro2-rating">
              {rating ? (
                <>
                  <em>★</em> {rating}
                </>
              ) : null}
              {rating && country ? <span className="calm-pro2-sep">·</span> : null}
              {country ? (
                <span className="calm-pro2-pais">
                  <IconPin size={14} />
                  {country}
                </span>
              ) : null}
            </span>
          ) : null}
        </div>
      </div>

      {pills.length > 0 ? (
        <div className="calm-pro2-pills">
          {pills.map((pill) => (
            <span key={pill} className="calm-pro2-chip">
              {pill}
            </span>
          ))}
        </div>
      ) : null}

      {credentials ? (
        <p className="calm-pro2-credentials">
          <IconEscudo size={17} />
          <span>{credentials}</span>
        </p>
      ) : null}

      {latest ? (
        <p className="calm-pro2-note">
          <i>i</i>
          <span>
            {calmProWroteLabel(latest.createdAt, props.now, props.timeZone, props.language)}:{" "}
            <b>“{latest.text}”</b>
          </span>
        </p>
      ) : null}

      <div className="calm-pro2-disponibles">
        <span className="calm-pro2-et">
          {t(props.language, {
            es: "Sesiones disponibles",
            en: "Available sessions",
            pt: "Sessões disponíveis"
          })}
        </span>
        <div className="calm-pro2-fila-disp">
          <b>{props.available}</b>
          {delPaquete ? <span>{delPaquete}</span> : null}
          <SessionCreditsMeter
            language={props.language}
            available={props.available}
            packageSize={props.packageSize}
            reserved={props.reserved}
            variant="home"
          />
        </div>
        <button type="button" className="calm-btn calm-btn--outline calm-pro2-buy" onClick={props.onBuyMore}>
          {t(props.language, {
            es: "Comprar más sesiones",
            en: "Buy more sessions",
            pt: "Comprar mais sessões"
          })}
        </button>
      </div>

      <div className="calm-pro2-botones">
        <button type="button" className="calm-btn calm-btn--outline" onClick={props.onChat}>
          <IconChat size={18} />
          {t(props.language, { es: "Escribile", en: "Write", pt: "Escreva" })}
        </button>
        <button type="button" className="calm-btn calm-btn--outline" onClick={props.onShareHowGoing}>
          <IconFeedback size={18} />
          {t(props.language, {
            es: "Contanos cómo te va",
            en: "Tell us how it's going",
            pt: "Conte como está"
          })}
        </button>
      </div>
    </article>
  );
}
