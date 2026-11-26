import type { SyntheticEvent } from "react";
import { textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";
import { professionalAccessibleName } from "../../lib/professionalDisplayName";
import {
  IconEscudo,
  IconFlecha,
  IconPin,
  IconReloj,
  IconSesiones,
  IconVideo
} from "../../../home/calm/calmIcons";
import {
  packageHireCredentialsLine,
  packageHireSpecialtyPills
} from "./lib/packageHireCredentials";
import type { CalmPayOption } from "./buildCalmPayOptions";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

export type PackageHirePro = {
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

/** Resumen derecha (desktop) / tarjeta compacta (mobile). */
export function PackageHireProSummary(props: {
  language: AppLanguage;
  professional: PackageHirePro;
  selected: CalmPayOption | null;
  currencyCode: string;
  blocked: boolean;
  compact?: boolean;
  showPayActions?: boolean;
  onContinue?: () => void;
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

  const bullets = props.compact
    ? [
        {
          icon: <IconVideo size={16} />,
          text: t(props.language, {
            es: "Videollamada de 50 min.",
            en: "50-min video call.",
            pt: "Videochamada de 50 min."
          })
        },
        {
          icon: <IconSesiones size={16} />,
          text: t(props.language, {
            es: "Elegís el día y el horario cuando quieras.",
            en: "You choose the day and time whenever you want.",
            pt: "Você escolhe o dia e o horário quando quiser."
          })
        },
        {
          icon: <IconReloj size={16} />,
          text: t(props.language, {
            es: "Reprogramás sin costo hasta 24 h antes.",
            en: "Reschedule free of charge up to 24h before.",
            pt: "Reagenda sem custo até 24 h antes."
          })
        }
      ]
    : [
        {
          icon: <IconVideo size={18} />,
          text: t(props.language, {
            es: "Videollamada de 50 min. El enlace te llega por mail y queda en Sesiones.",
            en: "50-min video call. The link arrives by email and stays in Sessions.",
            pt: "Videochamada de 50 min. O link chega por e-mail e fica em Sessões."
          })
        },
        {
          icon: <IconSesiones size={18} />,
          text: t(props.language, {
            es: "El día y el horario los elegís cuando quieras, antes o después de pagar.",
            en: "You choose the day and time whenever you want, before or after paying.",
            pt: "Você escolhe o dia e o horário quando quiser, antes ou depois de pagar."
          })
        },
        {
          icon: <IconReloj size={18} />,
          text: t(props.language, {
            es: "Podés reprogramar sin costo hasta 24 h antes.",
            en: "You can reschedule free of charge up to 24h before.",
            pt: "Você pode reagendar sem custo até 24 h antes."
          })
        }
      ];

  return (
    <aside className={`package-hire-resumen${props.compact ? " package-hire-resumen--tel" : ""}`}>
      <span className="package-hire-resumen-kicker">
        {t(props.language, { es: "Contratás con", en: "You’re hiring", pt: "Você contrata com" })}
      </span>
      <div className="package-hire-resumen-con">
        {photo ? (
          <img
            className="package-hire-avatar"
            src={photo}
            alt=""
            width={props.compact ? 48 : 56}
            height={props.compact ? 48 : 56}
            onError={props.onImageFallback}
          />
        ) : (
          <span className="package-hire-avatar package-hire-avatar--fallback" aria-hidden="true">
            {name.slice(0, 1)}
          </span>
        )}
        <div>
          <b>{name}</b>
          <span className="package-hire-califica">
            {rating ? (
              <>
                <span className="package-hire-estrella" aria-hidden="true">
                  ★
                </span>{" "}
                {rating}
              </>
            ) : null}
            {rating && props.professional.countryLabel ? <span className="package-hire-sep">·</span> : null}
            {props.professional.countryLabel ? (
              <span className="package-hire-pais">
                <IconPin size={14} />
                {props.professional.countryLabel}
              </span>
            ) : null}
          </span>
        </div>
      </div>
      {pills.length > 0 ? (
        <div className="package-hire-pills">
          {pills.map((pill) => (
            <span key={pill} className="package-hire-pill">
              {pill}
            </span>
          ))}
        </div>
      ) : null}
      {!props.compact && credentials ? (
        <p className="package-hire-credenciales">
          <IconEscudo size={17} />
          {credentials}
        </p>
      ) : null}
      {!props.compact ? <div className="package-hire-linea" /> : null}
      {bullets.map((item) => (
        <div key={item.text} className="package-hire-item">
          <span className="package-hire-item-ico">{item.icon}</span>
          <span>{item.text}</span>
        </div>
      ))}
      {props.showPayActions && props.selected ? (
        <>
          <div className="package-hire-linea" />
          <div className="package-hire-fila">
            <span>{props.selected.summaryLabel}</span>
            <span>{props.selected.totalAmount}</span>
          </div>
          <div className="package-hire-total">
            <span>
              {t(props.language, {
                es: "Total a pagar ahora",
                en: "Total to pay now",
                pt: "Total a pagar agora"
              })}
            </span>
            <b>
              {props.selected.totalAmount}{" "}
              <small>{props.currencyCode}</small>
            </b>
          </div>
          <button
            type="button"
            className="package-hire-continuar"
            disabled={props.blocked}
            onClick={props.onContinue}
          >
            {t(props.language, {
              es: "Continuar al pago",
              en: "Continue to payment",
              pt: "Continuar para o pagamento"
            })}
            <IconFlecha size={16} />
          </button>
          <p className="package-hire-privado">
            <IconEscudo size={16} />
            {t(props.language, {
              es: "Es el monto exacto que vas a ver en el pago.",
              en: "This is the exact amount you will see at checkout.",
              pt: "É o valor exato que você vai ver no pagamento."
            })}
          </p>
        </>
      ) : null}
    </aside>
  );
}
