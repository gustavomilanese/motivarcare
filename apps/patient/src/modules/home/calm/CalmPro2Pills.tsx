/** Pastillas de especialidad pro2 — distintas, máx. 3, scroll horizontal si sobran. */
export function CalmPro2Pills(props: { pills: string[] }) {
  if (props.pills.length === 0) return null;
  return (
    <div className="calm-pro2-pills" role="list">
      {props.pills.map((pill) => (
        <span key={pill} className="calm-pro2-chip" role="listitem" title={pill}>
          {pill}
        </span>
      ))}
    </div>
  );
}
