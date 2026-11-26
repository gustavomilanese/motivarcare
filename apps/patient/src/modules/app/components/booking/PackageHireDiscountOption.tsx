import { textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Opción dashed de código de descuento (UI; el cobro no aplica código aún). */
export function PackageHireDiscountOption(props: {
  language: AppLanguage;
  selected: boolean;
  compact?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={props.selected}
      className={`package-hire-opcion package-hire-opcion--discount${props.selected ? " is-elegida" : ""}`}
      onClick={props.onSelect}
    >
      <span className="package-hire-radio package-hire-radio--dashed" aria-hidden="true" />
      <span className="package-hire-opcion-info">
        <span className="package-hire-opcion-titulo">
          {t(props.language, {
            es: "Usar un código de descuento",
            en: "Use a discount code",
            pt: "Usar um código de desconto"
          })}
        </span>
        {!props.compact ? (
          <span className="package-hire-opcion-peq">
            {t(props.language, {
              es: "Si tu empresa o tu obra social te dio uno.",
              en: "If your company or health plan gave you one.",
              pt: "Se sua empresa ou plano de saúde te deu um."
            })}
          </span>
        ) : null}
      </span>
    </button>
  );
}
