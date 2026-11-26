import { MotivarCareLoader } from "@therapy/ui";
import { textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";
import { IconFlecha } from "../../home/calm/calmIcons";
import type { ReserveMode } from "./lib/reserveMode";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Barra sticky inferior (barra-pago sobre-nav). */
export function ReserveMobileBar(props: {
  language: AppLanguage;
  mode: ReserveMode;
  summary: string;
  priceLabel?: string | null;
  currencyCode?: string | null;
  footnote?: string | null;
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
    <div className="reserve-barra">
      <div className="reserve-barra-total">
        <span>{props.summary}</span>
        {props.mode === "pay" && props.priceLabel ? (
          <b>
            {props.priceLabel} {props.currencyCode ? <small>{props.currencyCode}</small> : null}
          </b>
        ) : null}
      </div>
      <button
        type="button"
        className="reserve-box-cta"
        disabled={props.blocked || props.loading}
        onClick={props.onConfirm}
      >
        {props.loading ? <MotivarCareLoader size={22} /> : null}
        {props.loading
          ? t(props.language, { es: "Confirmando…", en: "Confirming…", pt: "Confirmando…" })
          : cta}
        {!props.loading ? <IconFlecha size={16} /> : null}
      </button>
      {props.footnote ? <span className="reserve-box-note">{props.footnote}</span> : null}
    </div>
  );
}
