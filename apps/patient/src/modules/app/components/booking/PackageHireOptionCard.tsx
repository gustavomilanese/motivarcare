import type { CalmPayOption } from "./buildCalmPayOptions";

/** Radio de paquete / encuentro inicial (lámina 7). */
export function PackageHireOptionCard(props: {
  option: CalmPayOption;
  selected: boolean;
  compact?: boolean;
  onSelect: () => void;
}) {
  const { option, selected } = props;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      className={`package-hire-opcion${selected ? " is-elegida" : ""}`}
      onClick={props.onSelect}
    >
      <span className="package-hire-radio" aria-hidden="true" />
      <span className="package-hire-opcion-info">
        <span className="package-hire-opcion-titulo">
          {props.compact && option.credits === 1
            ? option.title.split(" · ")[0]
            : option.title}
          {!props.compact && option.chip ? (
            <span className={`package-hire-chip package-hire-chip--${option.chipTone ?? "lima"}`}>
              {option.chip}
            </span>
          ) : null}
        </span>
        <span className="package-hire-opcion-peq">{option.detail}</span>
        {props.compact && option.chip ? (
          <span className={`package-hire-chip package-hire-chip--${option.chipTone ?? "lima"}`}>
            {option.chip}
          </span>
        ) : null}
      </span>
      <span className="package-hire-opcion-precio">
        <b>{option.priceAmount}</b>
        <small>{props.compact ? option.priceMeta.split(" · ")[0] : option.priceMeta}</small>
      </span>
    </button>
  );
}
