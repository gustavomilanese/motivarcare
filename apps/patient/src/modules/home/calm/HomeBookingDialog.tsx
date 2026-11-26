import { type SyntheticEvent, useMemo } from "react";
import {
  convertUsdMajorToDisplayMajor,
  resolvePatientChangeNoticeHours,
  type AppLanguage,
  type DisplayFxRates,
  type SupportedCurrency
} from "@therapy/i18n-config";
import { formatPackageHireAmount } from "../../app/components/booking/lib/packageHireMoney";
import { professionalPhotoSrc } from "../../app/services/api";
import type { Booking, Professional, TimeSlot } from "../../app/types";
import { ReserveFlow } from "../../booking/reserve/ReserveFlow";
import { resolveReserveMode } from "../../booking/reserve/lib/reserveMode";
import { useHomeBooking } from "./useHomeBooking";

/** Reserva desde el Inicio: overlay lámina 8; al cerrar o confirmar no cambia de sección. */
export function HomeBookingDialog(props: {
  open: boolean;
  language: AppLanguage;
  timeZone: string;
  authToken: string | null;
  professional: Professional | null;
  photoUrl: string | null;
  creditsRemaining: number;
  packageSize?: number;
  trialRebook?: boolean;
  currency?: SupportedCurrency;
  fxRates?: DisplayFxRates;
  residencyCountry?: string | null;
  bookings: Booking[];
  preferredStartsAt?: string | null;
  onClose: () => void;
  onConfirm: (
    professionalId: string,
    slot: TimeSlot,
    useTrialSession: boolean,
    holdId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onNeedPayment?: () => void;
  onBuyMore?: () => void;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
}) {
  const mode = resolveReserveMode({
    panelMode: "new",
    creditsRemaining: props.creditsRemaining,
    canReschedule: true,
    trialRebook: props.trialRebook
  });

  const booking = useHomeBooking({
    open: props.open,
    authToken: props.authToken,
    professionalId: props.professional?.id ?? null,
    language: props.language,
    bookings: props.bookings,
    preferredStartsAt: props.preferredStartsAt,
    acquireHold: mode !== "pay",
    useTrialSession: Boolean(props.trialRebook) && props.creditsRemaining <= 0,
    onConfirm: props.onConfirm
  });

  const priceLabel = useMemo(() => {
    if (!props.currency || props.professional?.sessionPriceUsd == null) return null;
    const local = convertUsdMajorToDisplayMajor(
      props.professional.sessionPriceUsd,
      props.currency,
      props.fxRates
    );
    return formatPackageHireAmount({
      amountMajor: local,
      displayCurrency: props.currency,
      language: props.language,
      residencyCountry: props.residencyCountry
    });
  }, [
    props.currency,
    props.fxRates,
    props.language,
    props.professional?.sessionPriceUsd,
    props.residencyCountry
  ]);

  if (!props.open || !props.professional) {
    return null;
  }

  return (
    <ReserveFlow
      language={props.language}
      timeZone={props.timeZone}
      mode={mode}
      professional={{
        fullName: props.professional.fullName,
        firstName: props.professional.firstName,
        lastName: props.professional.lastName,
        title: props.professional.title,
        rating: props.professional.rating,
        verified: props.professional.verified,
        yearsExperience: props.professional.yearsExperience,
        specialties: props.professional.specialties,
        approach: props.professional.approach,
        photoUrl: professionalPhotoSrc(props.photoUrl) || null
      }}
      slots={booking.slots}
      slotsLoading={booking.slotsLoading}
      selectedSlotId={booking.selectedSlotId}
      creditsRemaining={props.creditsRemaining}
      packageSize={props.packageSize ?? Math.max(props.creditsRemaining, 4)}
      noticeHours={resolvePatientChangeNoticeHours(props.professional.cancellationHours)}
      priceLabel={priceLabel}
      currencyCode={props.currency ?? null}
      error={booking.error || null}
      confirmBlocked={
        mode === "pay"
          ? !booking.selectedSlotId || booking.submitting
          : !booking.canConfirm || booking.submitting || booking.holdLoading
      }
      confirmLoading={mode === "pay" ? booking.submitting : booking.submitting || booking.holdLoading}
      onBack={props.onClose}
      onSelectSlot={(slotId) => {
        void booking.selectSlot(slotId);
      }}
      onConfirm={() => {
        if (mode === "pay") {
          props.onNeedPayment?.();
          props.onClose();
          return;
        }
        void booking.confirm().then((saved) => {
          if (saved) props.onClose();
        });
      }}
      onBuyMore={props.onBuyMore}
      onImageFallback={props.onImageFallback}
    />
  );
}
