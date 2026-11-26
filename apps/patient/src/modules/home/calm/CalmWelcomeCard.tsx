import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { IconFlecha } from "./calmIcons";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

const STEPS: LocalizedText[] = [
  { es: "Elegí a tu profesional", en: "Choose your professional", pt: "Escolha seu profissional" },
  { es: "Elegí un horario", en: "Choose a time", pt: "Escolha um horário" },
  { es: "Elegí cómo pagar", en: "Choose how to pay", pt: "Escolha como pagar" },
  { es: "Confirmá la reserva", en: "Confirm the booking", pt: "Confirme a reserva" }
];

/** Inicio caso 3 (Ronda 2): bosque “Primeros pasos”. */
export function CalmWelcomeCard(props: { language: AppLanguage; onFindProfessional: () => void }) {
  return (
    <article className="calm-welcome">
      <p className="calm-chip calm-welcome-chip">
        {t(props.language, { es: "Primeros pasos", en: "First steps", pt: "Primeiros passos" })}
      </p>
      <div>
        <h2 className="calm-welcome-title">
          {t(props.language, {
            es: "Encontrá a tu terapeuta",
            en: "Find your therapist",
            pt: "Encontre seu terapeuta"
          })}
        </h2>
        <p className="calm-welcome-sub">
          {t(props.language, {
            es: "Te sugerimos profesionales según lo que contaste en el cuestionario.",
            en: "We suggest professionals based on what you shared in the questionnaire.",
            pt: "Sugerimos profissionais conforme o que você contou no questionário."
          })}
        </p>
      </div>
      <ol className="calm-steps">
        {STEPS.map((step, index) => (
          <li key={step.es} className={index === 0 ? "is-current" : "is-pending"}>
            <span>{index + 1}</span>
            {t(props.language, step)}
          </li>
        ))}
      </ol>
      <div className="calm-welcome-actions">
        <button className="calm-btn calm-btn--yellow calm-btn--large" type="button" onClick={props.onFindProfessional}>
          {t(props.language, { es: "Ver terapeutas", en: "See therapists", pt: "Ver terapeutas" })}
          <IconFlecha size={18} />
        </button>
        <p>
          {t(props.language, {
            es: "Cada terapeuta define su precio. Sin suscripción.",
            en: "Each therapist sets their price. No subscription.",
            pt: "Cada terapeuta define o preço. Sem assinatura."
          })}
        </p>
      </div>
    </article>
  );
}
