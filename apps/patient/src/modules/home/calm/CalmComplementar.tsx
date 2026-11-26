import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { IconFlecha } from "./calmIcons";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

const SUGGESTIONS: Array<{ id: string; label: LocalizedText; highlight?: boolean }> = [
  {
    id: "couple",
    highlight: true,
    label: { es: "Terapia de pareja", en: "Couples therapy", pt: "Terapia de casal" }
  },
  {
    id: "mindfulness",
    label: { es: "Mindfulness y relajación", en: "Mindfulness & relaxation", pt: "Mindfulness e relaxamento" }
  },
  {
    id: "sleep",
    label: { es: "Sueño y descanso", en: "Sleep & rest", pt: "Sono e descanso" }
  },
  {
    id: "self-esteem",
    label: { es: "Autoestima", en: "Self-esteem", pt: "Autoestima" }
  }
];

/** Widget “Para complementar tu proceso” (Ronda 2). */
export function CalmComplementar(props: {
  language: AppLanguage;
  currentApproach?: string | null;
  onBrowse: () => void;
  onSuggestion?: (suggestionId: string) => void;
}) {
  const approach = (props.currentApproach ?? "").trim();

  return (
    <div className="calm-complementar">
      <div className="calm-comp-cab">
        <b>
          {t(props.language, {
            es: "Para complementar tu proceso",
            en: "To complement your process",
            pt: "Para complementar seu processo"
          })}
        </b>
        <span>
          {t(props.language, {
            es: "Según lo que nos contaste",
            en: "Based on what you shared",
            pt: "Conforme o que você nos contou"
          })}
        </span>
      </div>

      <div className="calm-comp-esp">
        {SUGGESTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`calm-esp-sug${item.highlight ? " is-modalidad" : ""}`}
            onClick={() => (props.onSuggestion ? props.onSuggestion(item.id) : props.onBrowse())}
          >
            {t(props.language, item.label)}
            <IconFlecha size={14} />
          </button>
        ))}
      </div>

      <div className="calm-comp-enfoque">
        <span className="calm-et-comp">
          {t(props.language, { es: "Otro enfoque", en: "Another approach", pt: "Outra abordagem" })}
        </span>
        <p>
          {approach
            ? t(props.language, {
                es: `Hoy trabajás con ${approach}. ¿Querés conocer otros enfoques, como el psicodinámico, el humanista o el sistémico?`,
                en: `You're working with ${approach}. Want to explore other approaches, like psychodynamic, humanistic, or systemic?`,
                pt: `Hoje você trabalha com ${approach}. Quer conhecer outras abordagens, como a psicodinâmica, humanista ou sistêmica?`
              })
            : t(props.language, {
                es: "¿Querés conocer otros enfoques, como el psicodinámico, el humanista o el sistémico?",
                en: "Want to explore other approaches, like psychodynamic, humanistic, or systemic?",
                pt: "Quer conhecer outras abordagens, como a psicodinâmica, humanista ou sistêmica?"
              })}
        </p>
        <button type="button" className="calm-text-link" onClick={props.onBrowse}>
          {t(props.language, {
            es: "Ver otros enfoques",
            en: "See other approaches",
            pt: "Ver outras abordagens"
          })}
          <IconFlecha size={14} />
        </button>
      </div>

      <div className="calm-comp-otros">
        <span className="calm-et-comp">
          {t(props.language, {
            es: "Otros profesionales",
            en: "Other professionals",
            pt: "Outros profissionais"
          })}
        </span>
        <div className="calm-rubros">
          <span className="calm-rubro-pill">
            {t(props.language, { es: "Nutrición", en: "Nutrition", pt: "Nutrição" })}
            <small>{t(props.language, { es: "Próximamente", en: "Coming soon", pt: "Em breve" })}</small>
          </span>
          <span className="calm-rubro-pill">
            {t(props.language, { es: "Psicopedagogía", en: "Psychopedagogy", pt: "Psicopedagogia" })}
            <small>{t(props.language, { es: "Próximamente", en: "Coming soon", pt: "Em breve" })}</small>
          </span>
        </div>
      </div>

      <button type="button" className="calm-text-link calm-comp-buscar" onClick={props.onBrowse}>
        {t(props.language, {
          es: "Buscar otro profesional",
          en: "Find another professional",
          pt: "Buscar outro profissional"
        })}
        <IconFlecha size={14} />
      </button>
    </div>
  );
}
