/** Bloque `.saludo` Ronda 2: fecha · Hola · bajada. */
export function CalmHomeSaludo(props: {
  kicker: string;
  greeting: string;
  nameEm?: string | null;
  lead?: string | null;
  leadClassName?: string;
}) {
  return (
    <header className="calm-saludo">
      <span className="calm-t-fecha">{props.kicker}</span>
      <h1 className="calm-t1">
        {props.greeting}
        {props.nameEm ? <em>{props.nameEm}</em> : null}
      </h1>
      {props.lead ? <p className={`calm-bajada${props.leadClassName ? ` ${props.leadClassName}` : ""}`}>{props.lead}</p> : null}
    </header>
  );
}
