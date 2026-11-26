import type { ReactNode } from "react";
import { IconCerrar } from "../../home/calm/calmIcons";

/** Panel a pantalla completa (Ronda 2 `panel-pleno`) para filtro / orden / respuestas. */
export function MatchingFullPanel(props: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="calm-match-panel" role="dialog" aria-modal="true" aria-label={props.title}>
      <div className="calm-match-panel-cab">
        <b>{props.title}</b>
        <button type="button" className="calm-match-panel-close" onClick={props.onClose} aria-label="Cerrar">
          <IconCerrar size={22} />
        </button>
      </div>
      <div className="calm-match-panel-cuerpo">{props.children}</div>
      {props.footer ? <div className="calm-match-panel-pie">{props.footer}</div> : null}
    </div>
  );
}
