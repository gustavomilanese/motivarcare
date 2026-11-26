import { useNavigate } from "react-router-dom";
import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { IconCheck, IconFlecha } from "./calmIcons";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Bloque “¿Es tu primera vez…?” (Ronda 2 `primera-vez`). */
export function CalmFirstTherapyCard(props: { language: AppLanguage }) {
  const navigate = useNavigate();
  return (
    <article className="calm-card calm-first-note">
      <div>
        <h3>
          {t(props.language, {
            es: "¿Es tu primera vez en terapia?",
            en: "Is this your first time in therapy?",
            pt: "É sua primeira vez em terapia?"
          })}
        </h3>
        <p>
          {t(props.language, {
            es: "No hace falta tener todo claro para empezar.",
            en: "You don't need to have it all figured out to start.",
            pt: "Não precisa ter tudo claro para começar."
          })}
        </p>
      </div>
      <ul>
        <li>
          <span aria-hidden="true">
            <IconCheck size={14} />
          </span>
          {t(props.language, {
            es: "La primera sesión es para conocerse.",
            en: "The first session is for getting to know each other.",
            pt: "A primeira sessão é para se conhecerem."
          })}
        </li>
        <li>
          <span aria-hidden="true">
            <IconCheck size={14} />
          </span>
          <span>
            {t(props.language, {
              es: "Te sugerimos que reserves un ",
              en: "We suggest booking an ",
              pt: "Sugerimos que reserve um "
            })}
            <b>
              {t(props.language, {
                es: "encuentro inicial",
                en: "initial meeting",
                pt: "encontro inicial"
              })}
            </b>
            {t(props.language, {
              es: " con un terapeuta. Si no te sentís a gusto, podés probar con otro hasta dar con el adecuado.",
              en: " with a therapist. If it doesn't feel right, you can try another until you find the right fit.",
              pt: " com um terapeuta. Se não se sentir à vontade, pode experimentar outro até encontrar o adequado."
            })}
          </span>
        </li>
      </ul>
      <button type="button" className="calm-text-link" onClick={() => navigate("/ayuda/preguntas-frecuentes")}>
        {t(props.language, {
          es: "Qué esperar de la primera sesión",
          en: "What to expect from the first session",
          pt: "O que esperar da primeira sessão"
        })}
        <IconFlecha size={16} />
      </button>
    </article>
  );
}
