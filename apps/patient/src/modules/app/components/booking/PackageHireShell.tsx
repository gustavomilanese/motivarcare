import type { ReactNode } from "react";
import { AuthBrand } from "../../../auth/AuthBrand";
import { IconAtras } from "../../../home/calm/calmIcons";

/** Shell lámina 7: marca arriba + Volver; sin nav lateral. */
export function PackageHireShell(props: {
  backLabel: string;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <div className="package-hire ronda2-tokens">
      <header className="package-hire-cab">
        <AuthBrand />
        <span className="package-hire-cab-space" aria-hidden="true" />
      </header>
      <div className="package-hire-body">
        <button type="button" className="package-hire-back" onClick={props.onBack}>
          <IconAtras size={18} />
          {props.backLabel}
        </button>
        {props.children}
      </div>
    </div>
  );
}
