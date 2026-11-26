import { textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";
import { formatClock } from "../../home/calm/calmHomeFormat";
import type { TimeSlot } from "../../app/types";
import { groupSlotsByDay } from "./lib/groupSlotsByDay";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Lista de días + horarios (lista-dias). */
export function ReserveDayList(props: {
  language: AppLanguage;
  timeZone: string;
  slots: TimeSlot[];
  loading: boolean;
  selectedSlotId: string;
  currentBookingStartsAt?: string | null;
  disabled?: boolean;
  timezoneHint: string;
  onSelect: (slotId: string) => void;
}) {
  if (props.loading) {
    return (
      <p className="reserve-days-status">
        {t(props.language, {
          es: "Cargando disponibilidad…",
          en: "Loading availability…",
          pt: "Carregando disponibilidade…"
        })}
      </p>
    );
  }

  if (props.slots.length === 0) {
    return (
      <>
        <p className="reserve-days-hint">{props.timezoneHint}</p>
        <p className="reserve-days-status">
          {t(props.language, {
            es: "Sin horarios publicados por ahora",
            en: "No published times right now",
            pt: "Sem horários publicados por enquanto"
          })}
        </p>
      </>
    );
  }

  const groups = groupSlotsByDay({
    slots: props.slots,
    timeZone: props.timeZone,
    language: props.language
  });

  return (
    <div className="reserve-days">
      <p className="reserve-days-hint">{props.timezoneHint}</p>
      <div className="reserve-lista-dias">
        {groups.map((group) => {
          const countLabel =
            group.slots.length === 1
              ? t(props.language, { es: "1 horario", en: "1 time", pt: "1 horário" })
              : replaceCount(props.language, group.slots.length);
          return (
            <section key={group.key} className="reserve-dia-sec">
              <div className="reserve-dia-cab">
                <b>{group.label}</b>
                <span className="reserve-dia-tenue">{countLabel}</span>
              </div>
              <div className="reserve-horarios">
                {group.slots.map((slot) => {
                  const isSelected = slot.id === props.selectedSlotId;
                  const isCurrent =
                    Boolean(props.currentBookingStartsAt) &&
                    Math.abs(Date.parse(slot.startsAt) - Date.parse(props.currentBookingStartsAt!)) < 60_000;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      className={`reserve-horario${isSelected ? " is-elegido" : ""}${isCurrent ? " is-actual" : ""}`}
                      disabled={props.disabled || isCurrent}
                      onClick={() => props.onSelect(slot.id)}
                    >
                      {formatClock(slot.startsAt, props.timeZone, props.language)}
                      {isCurrent ? (
                        <small>
                          {t(props.language, {
                            es: "La que cambiás",
                            en: "Current one",
                            pt: "A que você muda"
                          })}
                        </small>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function replaceCount(language: AppLanguage, count: number): string {
  const template = textByLanguage(language, {
    es: "{count} horarios",
    en: "{count} times",
    pt: "{count} horários"
  } satisfies LocalizedText);
  return template.replace("{count}", String(count));
}
