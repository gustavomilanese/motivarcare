import { textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";
import { IconFlecha } from "../../../home/calm/calmIcons";
import type { CalmPayOption } from "./buildCalmPayOptions";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Barra sticky inferior en teléfono. */
export function PackageHireMobileBar(props: {
  language: AppLanguage;
  selected: CalmPayOption;
  currencyCode: string;
  blocked: boolean;
  onContinue: () => void;
}) {
  const label =
    props.selected.credits === 1
      ? t(props.language, {
          es: "Total · encuentro inicial",
          en: "Total · initial meeting",
          pt: "Total · encontro inicial"
        })
      : t(props.language, {
          es: `Total · ${props.selected.credits} sesiones`,
          en: `Total · ${props.selected.credits} sessions`,
          pt: `Total · ${props.selected.credits} sessões`
        });

  return (
    <div className="package-hire-barra">
      <div className="package-hire-barra-total">
        <span>{label}</span>
        <b>
          {props.selected.totalAmount} <small>{props.currencyCode}</small>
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
    </div>
  );
}
