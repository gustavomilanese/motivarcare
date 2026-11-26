import type { SyntheticEvent } from "react";
import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { professionalAccessibleName } from "../../app/lib/professionalDisplayName";
import { professionalPhotoSrc } from "../../app/services/api";
import type { Message, Professional } from "../../app/types";
import { IconChat } from "./calmIcons";
import { calmProRatingLabel, calmProWroteLabel } from "./calmProMessageLabel";
import { useProfessionalThreadPreview } from "./useProfessionalThreadPreview";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Columna derecha del inicio con sesión: ficha compacta (nombre → perfil). */
export function CalmSideProfessional(props: {
  language: AppLanguage;
  timeZone: string;
  now: Date;
  professional: Professional;
  photoUrl: string | null;
  messages: Message[];
  authToken: string | null;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
  onChat: () => void;
  onProfile: () => void;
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

  return (
    <article className="calm-card calm-side-pro">
      <div className="calm-side-pro-row">
        <img
          src={professionalPhotoSrc(props.photoUrl)}
          alt=""
          width={48}
          height={48}
          onError={props.onImageFallback}
        />
        <div className="calm-side-pro-id">
          <span>{t(props.language, { es: "Tu profesional", en: "Your professional", pt: "Seu profissional" })}</span>
          <button type="button" className="calm-side-pro-name" onClick={props.onProfile}>
            {name}
          </button>
          {rating ? (
            <p>
              <em>★</em> {rating}
            </p>
          ) : null}
        </div>
        <button type="button" className="calm-btn calm-btn--outline calm-side-pro-chat" onClick={props.onChat}>
          <IconChat size={18} />
          {t(props.language, { es: "Escribile", en: "Write", pt: "Escreva" })}
        </button>
      </div>
      {latest ? (
        <p className="calm-side-pro-note">
          <i>i</i>
          <span>
            {calmProWroteLabel(latest.createdAt, props.now, props.timeZone, props.language)}:{" "}
            <b>“{latest.text}”</b>
          </span>
        </p>
      ) : null}
    </article>
  );
}
