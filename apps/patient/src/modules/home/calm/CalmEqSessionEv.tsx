/** Pastilla de sesión en eq-cal: nombre + hora en 2 líneas (Ronda 2). */
export function CalmEqSessionEv(props: {
  name: string;
  time: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="calm-eq-ev is-session"
      aria-label={props.label}
      onClick={props.onClick}
    >
      <span className="calm-eq-ev__name">{props.name}</span>
      <span className="calm-eq-ev__time">{props.time}</span>
    </button>
  );
}
