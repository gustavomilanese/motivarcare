import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { intakeOptionLabel } from "../../intake/lib/intakeOptionLabels";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

function pieces(raw: string | undefined): string[] {
  return (raw ?? "")
    .split("\n")
    .map((piece) => piece.trim())
    .filter(Boolean)
    .map((piece) => (piece.includes(": ") ? piece.slice(0, piece.indexOf(": ")) : piece))
    .slice(0, 8);
}

export function CalmPickFilters(props: {
  language: AppLanguage;
  answers: Record<string, string>;
}) {
  const reasons = [
    ...pieces(props.answers.mainReason),
    ...pieces(props.answers.therapyGoal),
    ...pieces(props.answers.emotionalState)
  ].filter((reason, index, all) => all.indexOf(reason) === index).slice(0, 3);

  return (
    <div className="calm-pick-filters">
      {reasons.map((reason) => (
        <span key={reason} className="calm-pick-filter">
          {intakeOptionLabel(props.language, reason)}
        </span>
      ))}
      <span className="calm-pick-filter calm-pick-filter--ghost">
        {t(props.language, { es: "Cambiar", en: "Change", pt: "Mudar" })}
      </span>
    </div>
  );
}

export function CalmIntakeSummary(props: {
  language: AppLanguage;
  answers: Record<string, string>;
  variant?: "rail" | "panel";
}) {
  const reasons = pieces(props.answers.mainReason);
  const firstTime = (props.answers.previousTherapy ?? "").startsWith("No,");
  const approach = pieces(props.answers.preferredApproach ?? props.answers.therapyApproach).slice(0, 2);
  const modality = pieces(props.answers.sessionFormat ?? props.answers.preferredModality).slice(0, 2);
  const schedule = pieces(props.answers.preferredSchedule ?? props.answers.availability).slice(0, 2);
  const budget = (props.answers.budget ?? props.answers.maxBudget ?? "").trim();
  const typeBits = [
    ...pieces(props.answers.therapyType),
    ...approach
  ].filter((item, index, all) => all.indexOf(item) === index).slice(0, 3);
  const prefs = [...modality, ...schedule].filter((item, index, all) => all.indexOf(item) === index).slice(0, 3);

  return (
    <aside className={`calm-intake-summary${props.variant === "panel" ? " calm-intake-summary--panel" : ""}`}>
      <p>{t(props.language, { es: "Lo que nos contaste", en: "What you told us", pt: "O que você nos contou" })}</p>
      {reasons.length > 0 ? (
        <div>
          <span>{t(props.language, { es: "Querés trabajar", en: "You want to work on", pt: "Quer trabalhar" })}</span>
          <ul>
            {reasons.map((reason) => (
              <li key={reason}>{intakeOptionLabel(props.language, reason)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {typeBits.length > 0 ? (
        <div>
          <span>{t(props.language, { es: "Tipo y enfoque", en: "Type and approach", pt: "Tipo e abordagem" })}</span>
          <ul>
            {typeBits.map((item) => (
              <li key={item}>{intakeOptionLabel(props.language, item)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {firstTime ? (
        <div>
          <span>{t(props.language, { es: "Tu experiencia", en: "Your experience", pt: "Sua experiência" })}</span>
          <ul>
            <li>
              {t(props.language, {
                es: "Primera vez en terapia",
                en: "First time in therapy",
                pt: "Primeira vez em terapia"
              })}
            </li>
          </ul>
        </div>
      ) : null}
      {prefs.length > 0 ? (
        <div>
          <span>{t(props.language, { es: "Preferís", en: "You prefer", pt: "Você prefere" })}</span>
          <ul>
            {prefs.map((item) => (
              <li key={item}>{intakeOptionLabel(props.language, item)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {budget ? (
        <div>
          <span>{t(props.language, { es: "Tu presupuesto", en: "Your budget", pt: "Seu orçamento" })}</span>
          <ul>
            <li>{intakeOptionLabel(props.language, budget)}</li>
          </ul>
        </div>
      ) : null}
      <small>
        {t(props.language, {
          es: "La compatibilidad compara tus respuestas con la experiencia y el enfoque de cada terapeuta. El precio es el de un encuentro inicial; los paquetes se eligen después.",
          en: "Compatibility compares your answers with each therapist’s experience and approach. The price is for an initial meeting; packages come later.",
          pt: "A compatibilidade compara suas respostas com a experiência e a abordagem de cada terapeuta. O preço é de um encontro inicial; os pacotes vêm depois."
        })}
      </small>
    </aside>
  );
}
