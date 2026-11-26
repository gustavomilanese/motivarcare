import { useMemo, type SyntheticEvent } from "react";
import { useNavigate } from "react-router-dom";
import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { professionalPhotoSrc } from "../../app/services/api";
import type { Booking, Professional, TimeSlot } from "../../app/types";
import { buildCalmWeekStrip } from "./buildCalmWeekStrip";
import { CalmEqSessionEv } from "./CalmEqSessionEv";
import { calmGivenName } from "./calmHomeFormat";
import { IconFlecha } from "./calmIcons";
import { useMobilePortal } from "../../app/hooks/useMobilePortal";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Agenda de la semana (Ronda 2 eq-cal / cal-tel) bajo la tarjeta de sesión. */
export function CalmWeekStrip(props: {
  language: AppLanguage;
  timeZone: string;
  now: Date;
  bookings: Booking[];
  freeSlots: TimeSlot[];
  showFreeSlots: boolean;
  assignedProfessional: Professional | null;
  professionals: Professional[];
  photoMap: Record<string, string>;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
  onOpenBooking: (bookingId: string) => void;
  onGoToBooking?: () => void;
}) {
  const navigate = useNavigate();
  const isMobile = useMobilePortal();
  const assignedId = props.assignedProfessional?.id ?? null;

  const model = useMemo(
    () =>
      buildCalmWeekStrip({
        now: props.now,
        timeZone: props.timeZone,
        language: props.language,
        bookings: props.bookings,
        freeSlots: props.freeSlots,
        showFreeSlots: props.showFreeSlots,
        professionals: props.professionals,
        photoMap: props.photoMap,
        assignedProfessionalId: assignedId
      }),
    [
      assignedId,
      props.bookings,
      props.freeSlots,
      props.language,
      props.now,
      props.photoMap,
      props.professionals,
      props.showFreeSlots,
      props.timeZone
    ]
  );

  const given = props.assignedProfessional ? calmGivenName(props.assignedProfessional) : "";
  const hasSession = model.days.some((day) => day.events.some((event) => event.kind === "session"));
  const hasFree = model.days.some((day) => day.events.some((event) => event.kind === "free"));

  return (
    <section className={`calm-eq-cal${isMobile ? " calm-eq-cal--tel" : ""}`} aria-label={model.rangeLabel}>
      <div className="calm-eq-cal-cab">
        <h2 className="calm-eq-titulo">
          <span className="calm-eq-solo-semana">
            {t(props.language, { es: "Esta semana", en: "This week", pt: "Esta semana" })}
          </span>
          {!isMobile ? <span className="calm-eq-solo-mes">{model.monthLabel}</span> : null}
        </h2>
        <span className="calm-eq-rango">{isMobile ? model.rangeLabel.replace(/ de /, " ") : model.rangeLabel}</span>
        <button type="button" className="calm-eq-expandir" onClick={() => navigate("/sessions")}>
          {t(props.language, { es: "Ver sesiones", en: "View sessions", pt: "Ver sessões" })}
          <IconFlecha size={14} />
        </button>
      </div>

      {isMobile ? (
        <>
          <div className="calm-sem-tel">
            {model.days.map((day) => {
              const session = day.events.find((event) => event.kind === "session");
              const free = day.events.find((event) => event.kind === "free");
              return (
                <div key={day.ymd} className={`calm-sem-tel-dt${day.isToday ? " is-today" : ""}`}>
                  <span className="calm-sem-tel-d">{day.weekdayShort}</span>
                  <span className="calm-sem-tel-n">{day.dayNumber}</span>
                  {session && session.kind === "session" && session.photoUrl ? (
                    <img
                      className="calm-sem-tel-m"
                      src={professionalPhotoSrc(session.photoUrl)}
                      alt=""
                      onError={props.onImageFallback}
                    />
                  ) : null}
                  {session && session.kind === "session" && !session.photoUrl ? (
                    <span className="calm-sem-tel-m is-dot" aria-hidden="true" />
                  ) : null}
                  {!session && free ? (
                    <span className="calm-sem-tel-marcas" aria-hidden="true">
                      <span className="calm-sem-tel-m is-libre" />
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
          {hasSession || hasFree ? (
            <div className="calm-ley-tel">
              {hasSession && given ? (
                <span>
                  <img
                    src={professionalPhotoSrc(
                      props.assignedProfessional
                        ? props.photoMap[props.assignedProfessional.id] ?? null
                        : null
                    )}
                    alt=""
                    onError={props.onImageFallback}
                  />
                  {t(props.language, {
                    es: `Sesión con ${given}`,
                    en: `Session with ${given}`,
                    pt: `Sessão com ${given}`
                  })}
                </span>
              ) : null}
              {hasFree && given ? (
                <span>
                  <i className="is-libre" aria-hidden="true" />
                  {t(props.language, {
                    es: `Horario libre de ${given}`,
                    en: `${given}'s open time`,
                    pt: `Horário livre de ${given}`
                  })}
                </span>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <div className="calm-eq-semana">
          {model.days.map((day) => (
            <div key={day.ymd} className={`calm-eq-dia${day.isToday ? " is-today" : ""}`}>
              <span className="calm-eq-d">{day.weekdayShort}</span>
              <span className="calm-eq-n">{day.dayNumber}</span>
              {day.events.map((event, index) => {
                if (event.kind === "session") {
                  return (
                    <CalmEqSessionEv
                      key={`${event.bookingId}-${index}`}
                      name={event.name}
                      time={event.time}
                      label={event.label}
                      onClick={() => props.onOpenBooking(event.bookingId)}
                    />
                  );
                }
                return (
                  <button
                    key={`free-${day.ymd}-${index}`}
                    type="button"
                    className="calm-eq-ev is-libre"
                    onClick={() => props.onGoToBooking?.()}
                  >
                    {event.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
