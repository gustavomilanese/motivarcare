import { replaceTemplate, textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";
import { IconChat, IconReloj } from "../../home/calm/calmIcons";
import { PATIENT_SUPPORT_EMAIL } from "../../app/constants/support";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Aviso: no se puede reprogramar (&lt;24 h). */
export function ReserveBlocked24(props: {
  language: AppLanguage;
  givenName: string;
  noticeHours: number;
}) {
  const name =
    props.givenName.trim() ||
    t(props.language, { es: "tu terapeuta", en: "your therapist", pt: "seu terapeuta" });
  const hours = String(props.noticeHours);

  return (
    <article className="reserve-aviso-24">
      <span className="reserve-aviso-ico" aria-hidden="true">
        <IconReloj size={20} />
      </span>
      <b>
        {t(props.language, {
          es: "Esta sesión ya no se puede reprogramar",
          en: "This session can no longer be rescheduled",
          pt: "Esta sessão já não pode ser reagendada"
        })}
      </b>
      <p>
        {replaceTemplate(
          t(props.language, {
            es: "Faltan menos de {hours} h para tu sesión con {name}. Los cambios se pueden hacer hasta {hours} h antes.",
            en: "There are fewer than {hours} h left before your session with {name}. Changes are allowed up to {hours} h before.",
            pt: "Faltam menos de {hours} h para sua sessão com {name}. As mudanças podem ser feitas até {hours} h antes."
          }),
          { hours, name }
        )}
      </p>
      <p>
        {t(props.language, {
          es: "Ante cualquier consulta, escribinos a soporte.",
          en: "If you need anything, write to support.",
          pt: "Em caso de dúvida, escreva para o suporte."
        })}
      </p>
      <a className="reserve-aviso-soporte" href={`mailto:${PATIENT_SUPPORT_EMAIL}`}>
        <IconChat size={16} />
        {t(props.language, {
          es: "Escribir a soporte",
          en: "Write to support",
          pt: "Escrever para o suporte"
        })}
      </a>
    </article>
  );
}
