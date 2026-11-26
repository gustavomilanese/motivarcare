import { replaceTemplate, textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";
import { IconSesiones } from "../../home/calm/calmIcons";
import { SessionCreditsMeter } from "../../home/calm/SessionCreditsMeter";
import type { ReserveMode } from "./lib/reserveMode";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Tarjeta verde de contexto (lámina 8). */
export function ReserveCtxCard(props: {
  language: AppLanguage;
  mode: ReserveMode;
  givenName: string;
  freeSlotsCount: number;
  monthLabel: string;
  creditsRemaining: number;
  packageSize: number;
  reservedCount?: number;
  changingLabel?: string | null;
  onBuyMore?: () => void;
}) {
  const name =
    props.givenName.trim() ||
    t(props.language, { es: "tu terapeuta", en: "your therapist", pt: "seu terapeuta" });

  const title =
    props.mode === "reschedule" || props.mode === "blocked24" ? (
      <>
        {t(props.language, { es: "Reprogramá tu ", en: "Reschedule your ", pt: "Reagende sua " })}
        <em>{t(props.language, { es: "sesión", en: "session", pt: "sessão" })}</em>
      </>
    ) : props.mode === "credit" ? (
      <>
        {t(props.language, { es: "Reservá tu próxima ", en: "Book your next ", pt: "Reserve sua próxima " })}
        <em>{t(props.language, { es: "sesión", en: "session", pt: "sessão" })}</em>
      </>
    ) : (
      <>
        {t(props.language, { es: "Reservá tu ", en: "Book your ", pt: "Reserve sua " })}
        <em>{t(props.language, { es: "sesión", en: "session", pt: "sessão" })}</em>
      </>
    );

  const slotsChip =
    props.freeSlotsCount > 0
      ? replaceTemplate(
          t(props.language, {
            es: "{count} horarios libres en {month}",
            en: "{count} free times in {month}",
            pt: "{count} horários livres em {month}"
          }),
          { count: String(props.freeSlotsCount), month: props.monthLabel }
        )
      : t(props.language, {
          es: "Sin horarios libres por ahora",
          en: "No free times right now",
          pt: "Sem horários livres por enquanto"
        });

  const creditLabel =
    props.creditsRemaining === 1
      ? t(props.language, { es: "1 sesión", en: "1 session", pt: "1 sessão" })
      : replaceTemplate(
          t(props.language, {
            es: "{count} sesiones",
            en: "{count} sessions",
            pt: "{count} sessões"
          }),
          { count: String(props.creditsRemaining) }
        );

  return (
    <article className="reserve-ctx">
      <h1 className="reserve-ctx-t">{title}</h1>
      {props.mode !== "blocked24" ? (
        <div className="reserve-ctx-datos">
          <span className="reserve-ctx-chip">
            <IconSesiones size={15} />
            {slotsChip}
          </span>
        </div>
      ) : null}

      {props.mode === "pay" ? (
        <p className="reserve-ctx-nota">
          <i aria-hidden="true">i</i>
          <span>
            {t(props.language, {
              es: "Te recomendamos reservar una sola sesión como ",
              en: "We recommend booking a single session as an ",
              pt: "Recomendamos reservar uma só sessão como "
            })}
            <b>
              {t(props.language, {
                es: "encuentro inicial",
                en: "initial meeting",
                pt: "encontro inicial"
              })}
            </b>
            {replaceTemplate(
              t(props.language, {
                es: ", para conocerse con {name}. Si se sienten a gusto, después pueden seguir con un paquete.",
                en: ", to get to know {name}. If it feels right, you can continue with a package later.",
                pt: ", para se conhecerem com {name}. Se se sentirem bem, depois podem seguir com um pacote."
              }),
              { name }
            )}
          </span>
        </p>
      ) : null}

      {props.mode === "credit" ? (
        <div className="reserve-ctx-linea">
          <SessionCreditsMeter
            language={props.language}
            available={props.creditsRemaining}
            packageSize={Math.max(props.packageSize, props.creditsRemaining)}
            reserved={props.reservedCount}
            variant="home"
          />
          <span>
            {t(props.language, { es: "Te queda ", en: "You have ", pt: "Resta " })}
            <b>{creditLabel}</b>
            {replaceTemplate(
              t(props.language, {
                es: " del paquete de {size} con {name}.",
                en: " left from the pack of {size} with {name}.",
                pt: " do pacote de {size} com {name}."
              }),
              {
                size: String(Math.max(props.packageSize, props.creditsRemaining)),
                name
              }
            )}
          </span>
          {props.onBuyMore ? (
            <button type="button" className="reserve-ctx-buy" onClick={props.onBuyMore}>
              {t(props.language, {
                es: "Comprar más sesiones",
                en: "Buy more sessions",
                pt: "Comprar mais sessões"
              })}
            </button>
          ) : null}
        </div>
      ) : null}

      {(props.mode === "reschedule" || props.mode === "blocked24") && props.changingLabel ? (
        <div className="reserve-ctx-linea reserve-ctx-linea--cambio">
          <span className="reserve-ctx-et">
            {t(props.language, {
              es: "Estás cambiando",
              en: "You’re changing",
              pt: "Você está mudando"
            })}
          </span>
          <b>{props.changingLabel}</b>
        </div>
      ) : null}
    </article>
  );
}
