import { type SyntheticEvent, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type AppLanguage, type DisplayFxRates, type LocalizedText, type SupportedCurrency, textByLanguage } from "@therapy/i18n-config";
import { professionalCountryLabel } from "../../app/lib/professionalCountryLabel";
import { findProfessionalById } from "../../app/lib/professionals";
import type { Booking, PatientAppState, Professional, TimeSlot } from "../../app/types";
import { CalmBetweenSessions } from "./CalmBetweenSessions";
import { CalmComplementar } from "./CalmComplementar";
import { CalmFirstSessionCard } from "./CalmFirstSessionCard";
import { CalmPro2Card } from "./CalmPro2Card";
import { CalmSessionCard } from "./CalmSessionCard";
import { CalmSuggestedList } from "./CalmSuggestedList";
import { CalmUpcomingList } from "./CalmUpcomingList";
import { CalmWeekStrip } from "./CalmWeekStrip";
import { CalmWelcomeCard } from "./CalmWelcomeCard";
import { resolveCalmHomeCase } from "./calmHomeCase";
import { countReservedPackageSessions } from "./countReservedPackageSessions";
import { CalmPortalToolbarRow } from "../../app/components/CalmPortalToolbarRow";
import {
  calmGivenName,
  formatDayHeading,
  formatWeekdayDate,
  patientFirstName,
  sessionTiming
} from "./calmHomeFormat";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

export function CalmHome(props: {
  language: AppLanguage;
  timeZone: string;
  state: PatientAppState;
  professionals: Professional[];
  professionalPhotoMap: Record<string, string>;
  nextBooking: Booking | null;
  activeProfessional: Professional | null;
  availableSessions: number;
  firstMeetBookingId: string | null;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
  onOpenBookingDetail: (bookingId: string) => void;
  onRescheduleBooking: (bookingId: string) => void;
  onGoToBooking: (professionalId: string) => void;
  onBookPreferredSlot?: (slot: TimeSlot) => void;
  bookingPreferredStartsAt?: string | null;
  currency: SupportedCurrency;
  fxRates?: DisplayFxRates;
  residencyCountry: string | null;
  onChooseProfessional: (professionalId?: string) => void;
  onBookTrial: () => void;
  onOpenChat: (professionalId: string) => void;
  onOpenProfile: () => void;
  onReserveAnother: () => void;
  onBuyAnother: () => void;
}) {
  const navigate = useNavigate();
  const [now] = useState(() => new Date());
  const session = props.state.session;
  const firstName = patientFirstName(session?.fullName, session?.firstName);
  // Detalle de la próxima sesión: el pro de esa reserva. Reservar/comprar: solo el vínculo (active).
  const bookingProfessional = props.nextBooking
    ? findProfessionalById(props.nextBooking.professionalId, props.professionals) ?? props.activeProfessional
    : props.activeProfessional;
  const reserveProfessional = props.activeProfessional;
  const photoFor = (professional: Professional | null) =>
    professional ? props.professionalPhotoMap[professional.id] ?? null : null;
  const reservedSessions = countReservedPackageSessions(
    props.state.bookings,
    now.getTime(),
    props.activeProfessional?.id
  );
  const homeCase = resolveCalmHomeCase({
    hasProfessional: Boolean(bookingProfessional),
    hasUpcomingBooking: Boolean(props.nextBooking)
  });
  const lead = useMemo(() => {
    if (homeCase === "new") {
      return t(props.language, {
        es: "Empecemos por encontrar a la persona que te va a acompañar.",
        en: "Let's start by finding the person who will be with you.",
        pt: "Vamos começar encontrando a pessoa que vai te acompanhar."
      });
    }
    if (homeCase === "assigned" && props.activeProfessional) {
      const given = calmGivenName(props.activeProfessional);
      const n = props.availableSessions;
      if (n <= 0) {
        return t(props.language, {
          es: given
            ? `Para reservar con ${given}, primero comprá sesiones.`
            : "Para reservar, primero comprá sesiones.",
          en: given ? `To book with ${given}, buy sessions first.` : "To book, buy sessions first.",
          pt: given
            ? `Para reservar com ${given}, compre sessões primeiro.`
            : "Para reservar, compre sessões primeiro."
        });
      }
      return t(props.language, {
        es:
          n === 1
            ? `Te queda 1 sesión disponible${given ? ` con ${given}` : ""}. Reservá la próxima cuando quieras.`
            : `Te quedan ${n} sesiones disponibles${given ? ` con ${given}` : ""}. Reservá la próxima cuando quieras.`,
        en:
          n === 1
            ? `You have 1 session left${given ? ` with ${given}` : ""}. Book the next one whenever you like.`
            : `You have ${n} sessions left${given ? ` with ${given}` : ""}. Book the next one whenever you like.`,
        pt:
          n === 1
            ? `Você tem 1 sessão disponível${given ? ` com ${given}` : ""}. Reserve a próxima quando quiser.`
            : `Você tem ${n} sessões disponíveis${given ? ` com ${given}` : ""}. Reserve a próxima quando quiser.`
      });
    }
    if (homeCase === "upcoming" && props.nextBooking && bookingProfessional) {
      const given = calmGivenName(bookingProfessional);
      const timing = sessionTiming(
        props.nextBooking.startsAt,
        props.nextBooking.endsAt,
        now,
        props.timeZone
      );
      if (timing.kind === "live") {
        return t(props.language, {
          es: given ? `Tu sesión con ${given} está en curso.` : "Tu sesión está en curso.",
          en: given ? `Your session with ${given} is in progress.` : "Your session is in progress.",
          pt: given ? `Sua sessão com ${given} está em andamento.` : "Sua sessão está em andamento."
        });
      }
      if (timing.kind === "soon") {
        return t(props.language, {
          es: given
            ? `Tu sesión con ${given} empieza en unos minutos.`
            : "Tu sesión empieza en unos minutos.",
          en: given
            ? `Your session with ${given} starts in a few minutes.`
            : "Your session starts in a few minutes.",
          pt: given
            ? `Sua sessão com ${given} começa em alguns minutos.`
            : "Sua sessão começa em alguns minutos."
        });
      }
      if (timing.kind === "today") {
        return t(props.language, {
          es: given ? `Hoy tenés sesión con ${given}.` : "Hoy tenés una sesión.",
          en: given ? `You have a session with ${given} today.` : "You have a session today.",
          pt: given ? `Hoje você tem sessão com ${given}.` : "Hoje você tem uma sessão."
        });
      }
      const when = formatWeekdayDate(props.nextBooking.startsAt, props.timeZone, props.language);
      return t(props.language, {
        es: given ? `Tu próxima sesión con ${given} es el ${when}.` : `Tu próxima sesión es el ${when}.`,
        en: given ? `Your next session with ${given} is ${when}.` : `Your next session is ${when}.`,
        pt: given ? `Sua próxima sessão com ${given} é ${when}.` : `Sua próxima sessão é ${when}.`
      });
    }
    return "";
  }, [
    bookingProfessional,
    homeCase,
    now,
    props.activeProfessional,
    props.availableSessions,
    props.language,
    props.nextBooking,
    props.timeZone
  ]);

  return (
    <div className="calm-home" data-calm-case={homeCase}>
      <CalmPortalToolbarRow mountId="dashboard-hero-toolbar-mount" />
      <header className="calm-head">
        <div>
          <p className="calm-kicker">
            {homeCase === "new"
              ? t(props.language, { es: "Te damos la bienvenida", en: "Welcome", pt: "Boas-vindas" })
              : formatDayHeading(now, props.timeZone, props.language)}
          </p>
          <h1>
            {firstName
              ? t(props.language, { es: "Hola, ", en: "Hi, ", pt: "Olá, " })
              : t(props.language, { es: "Hola.", en: "Hi.", pt: "Olá." })}
            {firstName ? <em>{firstName}.</em> : null}
          </h1>
          {lead ? (
            <p
              className={
                homeCase === "assigned" || homeCase === "upcoming"
                  ? "calm-lead calm-lead--desktop-only"
                  : "calm-lead"
              }
            >
              {lead}
            </p>
          ) : null}
        </div>
      </header>

      <div className="calm-top">
        {homeCase === "new" ? (
          <CalmWelcomeCard language={props.language} onFindProfessional={() => props.onChooseProfessional()} />
        ) : (
          <div className="calm-main-col">
            {homeCase === "assigned" && bookingProfessional ? (
              <CalmFirstSessionCard
                language={props.language}
                timeZone={props.timeZone}
                now={now}
                professional={bookingProfessional}
                availableSessions={props.availableSessions}
                selectedStartsAt={props.bookingPreferredStartsAt}
                onBook={() => {
                  if (!reserveProfessional) return;
                  props.onGoToBooking(reserveProfessional.id);
                }}
                onBookSlot={(slot) => {
                  if (props.onBookPreferredSlot) {
                    props.onBookPreferredSlot(slot);
                    return;
                  }
                  if (!reserveProfessional) return;
                  props.onGoToBooking(reserveProfessional.id);
                }}
                onBuyPackage={props.onBuyAnother}
              />
            ) : (
              <CalmSessionCard
                language={props.language}
                timeZone={props.timeZone}
                now={now}
                booking={props.nextBooking}
                professional={bookingProfessional}
                photoUrl={photoFor(bookingProfessional)}
                availableSessions={props.availableSessions}
                showJoinTour={Boolean(
                  props.firstMeetBookingId &&
                    props.nextBooking &&
                    props.firstMeetBookingId === props.nextBooking.id
                )}
                onImageFallback={props.onImageFallback}
                onRescheduleBooking={props.onRescheduleBooking}
                onGoToBooking={() => {
                  if (!reserveProfessional) return;
                  props.onGoToBooking(reserveProfessional.id);
                }}
                onBuySessions={props.onBuyAnother}
                onChooseProfessional={() => props.onChooseProfessional()}
                onBookTrial={props.onBookTrial}
                onOpenProfile={props.onOpenProfile}
              />
            )}
            <CalmWeekStrip
              language={props.language}
              timeZone={props.timeZone}
              now={now}
              bookings={props.state.bookings}
              freeSlots={reserveProfessional?.slots ?? []}
              showFreeSlots={homeCase === "assigned"}
              assignedProfessional={props.activeProfessional}
              professionals={props.professionals}
              photoMap={props.professionalPhotoMap}
              onImageFallback={props.onImageFallback}
              onOpenBooking={props.onOpenBookingDetail}
              onGoToBooking={() => {
                if (!reserveProfessional) return;
                props.onGoToBooking(reserveProfessional.id);
              }}
            />
            <CalmBetweenSessions
              language={props.language}
              timeZone={props.timeZone}
              now={now}
              authToken={props.state.authToken}
              mode={homeCase === "assigned" ? "assigned" : "between"}
            />
          </div>
        )}
        {homeCase === "new" ? (
          <CalmSuggestedList
            language={props.language}
            professionals={props.professionals}
            photoMap={props.professionalPhotoMap}
            currency={props.currency}
            fxRates={props.fxRates}
            residencyCountry={props.residencyCountry}
            onImageFallback={props.onImageFallback}
            onOpenAll={() => props.onChooseProfessional()}
            onPick={(professionalId) => props.onChooseProfessional(professionalId)}
          />
        ) : props.activeProfessional ? (
          <div className="calm-side">
            <CalmPro2Card
              language={props.language}
              timeZone={props.timeZone}
              now={now}
              professional={props.activeProfessional}
              photoUrl={photoFor(props.activeProfessional)}
              messages={props.state.messages}
              authToken={props.state.authToken}
              available={props.availableSessions}
              packageName={props.state.subscription.packageName}
              packageSize={props.state.subscription.creditsTotal}
              reserved={reservedSessions}
              countryLabel={professionalCountryLabel(props.activeProfessional.birthCountry)}
              onImageFallback={props.onImageFallback}
              onChat={() => props.onOpenChat(props.activeProfessional!.id)}
              onProfile={props.onOpenProfile}
              onBuyMore={props.onBuyAnother}
              onShareHowGoing={() => navigate("/diario/nueva")}
            />
            <CalmComplementar
              language={props.language}
              currentApproach={props.activeProfessional.approach}
              onBrowse={() => props.onChooseProfessional()}
            />
          </div>
        ) : null}
      </div>

      {homeCase === "upcoming" ? (
        <div className="calm-mobile-follow">
          <CalmUpcomingList
            language={props.language}
            timeZone={props.timeZone}
            now={now}
            bookings={props.state.bookings}
            assignedProfessionalId={props.activeProfessional?.id}
            professionals={props.professionals}
            photoMap={props.professionalPhotoMap}
            excludeBookingId={props.nextBooking?.id}
            limit={3}
            onImageFallback={props.onImageFallback}
            onOpenBooking={props.onOpenBookingDetail}
            onRescheduleBooking={props.onRescheduleBooking}
          />
        </div>
      ) : null}

      {homeCase === "new" ? (
        <CalmBetweenSessions
          language={props.language}
          timeZone={props.timeZone}
          now={now}
          authToken={props.state.authToken}
          mode="welcome"
        />
      ) : null}
    </div>
  );
}
