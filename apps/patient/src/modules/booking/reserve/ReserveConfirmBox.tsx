import { MotivarCareLoader } from "@therapy/ui";
import { textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";
import { IconFlecha, IconSesiones } from "../../home/calm/calmIcons";
import type { ReserveMode } from "./lib/reserveMode";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Caja derecha desktop / acciones de confirmación. */
export function ReserveConfirmBox(props: {
  language: AppLanguage;
  mode: ReserveMode;
  whenLabel: string | null;
  timezoneMeta: string;
  footnote: string | null;
  priceLabel?: string | null;
  currencyCode?: string | null;
  blocked: boolean;
  loading?: boolean;
  onConfirm: () => void;
}) {
  const cta =
    props.mode === "reschedule"
      ? t(props.language, {
          es: "Reprogramar sesión",
          en: "Reschedule session",
          pt: "Reagendar sessão"
        })
      : props.mode === "pay"
        ? t(props.language, {
            es: "Reservar y proceder al pago",
            en: "Book and continue to payment",
            pt: "Reservar e ir ao pagamento"
          })
        : t(props.language, {
            es: "Reservar sesión",
            en: "Book session",
            pt: "Reservar sessão"
          });

  return (
    <div className="reserve-box">
      <span className="reserve-box-et">
        {props.mode === "reschedule"
          ? t(props.language, { es: "Nueva fecha", en: "New date", pt: "Nova data" })
          : t(props.language, { es: "Tu sesión", en: "Your session", pt: "Sua sessão" })}
      </span>
      {props.whenLabel ? (
        <b className="reserve-box-cuando">{props.whenLabel}</b>
      ) : (
        <b className="reserve-box-cuando reserve-box-cuando--empty">
          {t(props.language, {
            es: "Elegí un horario",
            en: "Pick a time",
            pt: "Escolha um horário"
          })}
        </b>
      )}
      <span className="reserve-box-peq">{props.timezoneMeta}</span>
      {props.mode === "pay" && props.priceLabel ? (
        <span className="reserve-box-precio">
          <b>{props.priceLabel}</b>
          {props.currencyCode ? <small>{props.currencyCode}</small> : null}
        </span>
      ) : null}
      <button
        type="button"
        className="reserve-box-cta"
        disabled={props.blocked || props.loading}
        onClick={props.onConfirm}
      >
        {props.loading ? (
          <MotivarCareLoader size={22} />
        ) : props.mode === "pay" ? (
          <IconFlecha size={16} />
        ) : (
          <IconSesiones size={16} />
        )}
        {props.loading
          ? t(props.language, { es: "Confirmando…", en: "Confirming…", pt: "Confirmando…" })
          : cta}
      </button>
      {props.footnote ? <span className="reserve-box-note">{props.footnote}</span> : null}
    </div>
  );
}
