import { type SyntheticEvent, useEffect, useMemo } from "react";
import {
  formatDateWithLocale,
  replaceTemplate,
  textByLanguage,
  type AppLanguage,
  type LocalizedText
} from "@therapy/i18n-config";
import { useMobilePortal } from "../../app/hooks/useMobilePortal";
import { calmGivenName } from "../../home/calm/calmHomeFormat";
import { IconAtras } from "../../home/calm/calmIcons";
import type { TimeSlot } from "../../app/types";
import { ReserveBlocked24 } from "./ReserveBlocked24";
import { ReserveConfirmBox } from "./ReserveConfirmBox";
import { ReserveCtxCard } from "./ReserveCtxCard";
import { ReserveDayList } from "./ReserveDayList";
import { ReserveMobileBar } from "./ReserveMobileBar";
import { ReserveProCard, type ReservePro } from "./ReserveProCard";
import type { ReserveMode } from "./lib/reserveMode";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

function formatWhen(params: {
  iso: string;
  timeZone: string;
  language: AppLanguage;
}): string {
  return formatDateWithLocale({
    value: params.iso,
    language: params.language,
    timeZone: params.timeZone,
    options: {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }
  });
}

function monthLabel(language: AppLanguage, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat(
      language === "en" ? "en-US" : language === "pt" ? "pt-BR" : "es-AR",
      { month: "long", timeZone }
    ).format(new Date());
  } catch {
    return "";
  }
}

/** Compositor lámina 8: reserva / reprogramar / bloqueo 24h. */
export function ReserveFlow(props: {
  language: AppLanguage;
  timeZone: string;
  mode: ReserveMode;
  professional: ReservePro;
  slots: TimeSlot[];
  slotsLoading: boolean;
  selectedSlotId: string;
  currentBookingStartsAt?: string | null;
  creditsRemaining: number;
  packageSize: number;
  reservedCount?: number;
  noticeHours: number;
  priceLabel?: string | null;
  currencyCode?: string | null;
  error?: string | null;
  confirmBlocked: boolean;
  confirmLoading?: boolean;
  holdNote?: string | null;
  onBack: () => void;
  onSelectSlot: (slotId: string) => void;
  onConfirm: () => void;
  onBuyMore?: () => void;
  onProfile?: () => void;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
}) {
  const isMobile = useMobilePortal();
  const given = calmGivenName(props.professional);

  useEffect(() => {
    const previousBody = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBody;
    };
  }, []);

  const selected = useMemo(
    () => props.slots.find((slot) => slot.id === props.selectedSlotId) ?? null,
    [props.slots, props.selectedSlotId]
  );

  const whenLabel = selected
    ? formatWhen({ iso: selected.startsAt, timeZone: props.timeZone, language: props.language })
    : null;

  const changingLabel = props.currentBookingStartsAt
    ? formatWhen({
        iso: props.currentBookingStartsAt,
        timeZone: props.timeZone,
        language: props.language
      })
    : null;

  const timezoneHint = replaceTemplate(
    t(props.language, {
      es: "Horarios libres de {name}, en tu hora",
      en: "Free times with {name}, in your timezone",
      pt: "Horários livres de {name}, no seu fuso"
    }),
    { name: given || t(props.language, { es: "tu terapeuta", en: "your therapist", pt: "seu terapeuta" }) }
  );

  const timezoneMeta = t(props.language, {
    es: "50 min",
    en: "50 min",
    pt: "50 min"
  });

  const footnote =
    props.mode === "credit" && props.creditsRemaining === 1
      ? replaceTemplate(
          t(props.language, {
            es: "Usás tu última sesión disponible con {name}",
            en: "You’re using your last available session with {name}",
            pt: "Você usa sua última sessão disponível com {name}"
          }),
          { name: given }
        )
      : props.mode === "reschedule"
        ? replaceTemplate(
            t(props.language, {
              es: "Sin costo: faltan más de {hours} h para tu sesión",
              en: "No charge: more than {hours} h left before your session",
              pt: "Sem custo: faltam mais de {hours} h para sua sessão"
            }),
            { hours: String(props.noticeHours) }
          )
        : null;

  const mobileSummary =
    props.mode === "reschedule"
      ? whenLabel
        ? replaceTemplate(
            t(props.language, {
              es: "Nueva fecha: {when}",
              en: "New date: {when}",
              pt: "Nova data: {when}"
            }),
            { when: whenLabel }
          )
        : t(props.language, {
            es: "Elegí un nuevo horario",
            en: "Pick a new time",
            pt: "Escolha um novo horário"
          })
      : whenLabel
        ? props.mode === "pay"
          ? `${whenLabel} · ${t(props.language, {
              es: "encuentro inicial",
              en: "initial meeting",
              pt: "encontro inicial"
            })}`
          : whenLabel
        : t(props.language, {
            es: "Elegí un horario",
            en: "Pick a time",
            pt: "Escolha um horário"
          });

  return (
    <div className="reserve-flow ronda2-tokens" role="dialog" aria-modal="true">
      <div className="reserve-flow-inner">
        <button type="button" className="reserve-volver" onClick={props.onBack}>
          <IconAtras size={18} />
          {t(props.language, { es: "Volver", en: "Back", pt: "Voltar" })}
        </button>

        <div className={`reserve-grilla${isMobile ? " reserve-grilla--tel" : ""}`}>
          <div className="reserve-col-izq">
            <ReserveCtxCard
              language={props.language}
              mode={props.mode}
              givenName={given}
              freeSlotsCount={props.slots.length}
              monthLabel={monthLabel(props.language, props.timeZone)}
              creditsRemaining={props.creditsRemaining}
              packageSize={props.packageSize}
              reservedCount={props.reservedCount}
              changingLabel={changingLabel}
              onBuyMore={props.mode === "credit" ? props.onBuyMore : undefined}
            />

            {isMobile ? (
              <ReserveProCard
                language={props.language}
                professional={props.professional}
                compact
                kicker={props.mode === "pay" ? "booking" : "therapist"}
                onProfile={props.onProfile}
                onImageFallback={props.onImageFallback}
              />
            ) : null}

            {props.mode === "blocked24" ? (
              <ReserveBlocked24
                language={props.language}
                givenName={given}
                noticeHours={props.noticeHours}
              />
            ) : (
              <ReserveDayList
                language={props.language}
                timeZone={props.timeZone}
                slots={props.slots}
                loading={props.slotsLoading}
                selectedSlotId={props.selectedSlotId}
                currentBookingStartsAt={props.currentBookingStartsAt}
                disabled={props.confirmLoading}
                timezoneHint={timezoneHint}
                onSelect={props.onSelectSlot}
              />
            )}

            {props.holdNote ? (
              <p className="reserve-hold-note" role="status">
                {props.holdNote}
              </p>
            ) : null}
            {props.error ? (
              <p className="reserve-error" role="alert">
                {props.error}
              </p>
            ) : null}
          </div>

          {!isMobile ? (
            <div className="reserve-col-der">
              <ReserveProCard
                language={props.language}
                professional={props.professional}
                kicker={props.mode === "pay" ? "booking" : "therapist"}
                onProfile={props.onProfile}
                onImageFallback={props.onImageFallback}
              />
              {props.mode !== "blocked24" ? (
                <ReserveConfirmBox
                  language={props.language}
                  mode={props.mode}
                  whenLabel={whenLabel}
                  timezoneMeta={timezoneMeta}
                  footnote={footnote}
                  priceLabel={props.priceLabel}
                  currencyCode={props.currencyCode}
                  blocked={props.confirmBlocked}
                  loading={props.confirmLoading}
                  onConfirm={props.onConfirm}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {isMobile && props.mode !== "blocked24" ? (
        <ReserveMobileBar
          language={props.language}
          mode={props.mode}
          summary={mobileSummary}
          priceLabel={props.priceLabel}
          currencyCode={props.currencyCode}
          footnote={footnote}
          blocked={props.confirmBlocked}
          loading={props.confirmLoading}
          onConfirm={props.onConfirm}
        />
      ) : null}
    </div>
  );
}
