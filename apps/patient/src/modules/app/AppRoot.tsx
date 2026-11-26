import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import {
  SUPPORTED_CURRENCIES,
  SUPPORTED_LANGUAGES,
  defaultDisplayCurrencyForMarket,
  defaultDisplayCurrencyForPatient,
  isSupportedCurrency,
  type AppLanguage,
  type LocalizedText,
  textByLanguage
} from "@therapy/i18n-config";
import { isMarket, joinFirstLastToFullName, type Market } from "@therapy/types";
import { resolvePatientPortalLanguage } from "../../patientPortalDefaultLanguage";
import { detectBrowserTimezone, syncUserTimezone } from "@therapy/auth";
import {
  mapBookingFromMineApi,
  isEphemeralClientBookingId,
  mergeRemoteWithLocalPatientBookings,
  sortBookingsByStartsAtAsc
} from "../booking/bookingMappers";
import {
  POST_TRIAL_CALENDAR_PENDING_SESSION_KEY,
  clearCalendarOfferContext,
  clearPostTrialCalendarPending,
  getCalendarOfferContext,
  peekPatientAuthCalendarConnectedSession,
  rememberPatientAuthCalendarConnectedSession,
  setCalendarOfferContext
} from "./constants";
import { AuthScreen } from "./pages/AuthScreen";
import { PatientForgotPasswordScreen } from "./pages/PatientForgotPasswordScreen";
import { PatientResetPasswordScreen } from "./pages/PatientResetPasswordScreen";
import { VerifyEmailRequiredScreen } from "./pages/VerifyEmailRequiredScreen";
import {
  VerifyEmailTokenScreen,
  type PatientVerifyEmailCompletePayload
} from "./pages/VerifyEmailTokenScreen";
import { MainPortal } from "./pages/MainPortal";
import {
  initialProfessionalDirectory,
  initialProfessionalPhotoMap
} from "./data/professionalsCatalog";
import {
  friendlyCalendarOAuthReturnMessage,
  friendlyCalendarOnboardingMessage
} from "./lib/friendlyPatientMessages";
import { sessionUserFromAuthMe } from "./lib/sessionFromAuthMe";
import { IntakeScreen } from "../intake/pages/IntakeScreen";
import { SafetyReferralScreen } from "../intake/pages/SafetyReferralScreen";
import { IntakeChatScreen } from "../intake/pages/IntakeChatScreen";
import {
  fetchActiveIntakeChatSession,
  type IntakeChatSessionDto
} from "../intake/services/intakeChatApi";
import { TreatmentChatFAB } from "../treatment-chat/components/TreatmentChatFAB";
import { patientMacaEligible } from "../treatment-chat/lib/patientMacaEligibility";
import { usePublicFeatures } from "./hooks/usePublicFeatures";
import { MotivarCarePageLoader } from "./components/MotivarCarePageLoader";
import { useDisplayFxRates } from "./hooks/useDisplayFxRates";
import { API_BASE, STORAGE_KEY, apiRequest, resolvePublicAssetUrl, setPatientApiUnauthorizedHandler } from "./services/api";
import {
  fetchPatientPortalCoreSyncShared,
  fetchPatientPortalDirectoryShared
} from "./lib/fetchPatientPortalSyncBatchShared";
import { isCheckoutCreditProtectionActive } from "./lib/checkoutCreditProtection";
import { fetchProfessionalDirectory } from "../matching/services/professionals";
import type {
  Booking,
  Message,
  PatientAppState,
  PatientProfile,
  Professional,
  RiskLevel,
  SessionUser,
  SubscriptionState,
  SubmitIntakeApiResponse
} from "./types";

const initialMessages: Message[] = [];
const CALENDAR_PROMPT_DISMISSED_USERS_KEY = "patient_calendar_prompt_dismissed_users";
/** Survives full-page Google OAuth redirect if localStorage is briefly empty (same origin). */
const CALENDAR_OAUTH_LOCAL_STORAGE_BACKUP_KEY = "mc_calendar_oauth_ls_backup";
function restorePatientPortalAfterCalendarOAuth(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    if (!params.get("calendar_sync")) {
      return;
    }
    const backup = window.sessionStorage.getItem(CALENDAR_OAUTH_LOCAL_STORAGE_BACKUP_KEY);
    if (backup && !window.localStorage.getItem(STORAGE_KEY)) {
      window.localStorage.setItem(STORAGE_KEY, backup);
    }
    window.sessionStorage.removeItem(CALENDAR_OAUTH_LOCAL_STORAGE_BACKUP_KEY);
  } catch {
    // ignore private mode / quota
  }
}

const defaultProfile: PatientProfile = {
  timezone: detectBrowserTimezone(),
  phone: "",
  emergencyContact: "",
  notificationsEmail: true,
  notificationsReminder: true,
  dashboardPhotoDataUrl: "",
  cards: []
};

const defaultState: PatientAppState = {
  session: null,
  authToken: null,
  googleCalendarConnected: false,
  emailVerificationRequired: false,
  /**
   * Si el usuario nunca eligió idioma, arrancamos detectando del browser
   * (o `?lang=` query). Permite que el reviewer de Google App Verification
   * vea la app en inglés sin tocar el selector. Usuarios reales con browser
   * en español siguen viendo `es` por default.
   */
  language: resolvePatientPortalLanguage(undefined),
  /** Por defecto se asume mercado AR; la moneda se sincroniza con `patientMarket`. */
  currency: defaultDisplayCurrencyForMarket("AR"),
  profileResidencyCountry: null,
  patientMarket: "AR",
  intake: null,
  onboardingFinalCompleted: false,
  therapistSelectionCompleted: false,
  selectedProfessionalId: "",
  assignedProfessionalId: null,
  assignedProfessionalName: null,
  activeChatProfessionalId: "",
  bookedSlotIds: [],
  favoriteProfessionalIds: [],
  bookings: [],
  trialUsedProfessionalIds: [],
  trialRebookAvailable: false,
  messages: initialMessages,
  subscription: {
    packageId: null,
    packageName: "Sin paquete activo",
    creditsTotal: 0,
    creditsRemaining: 0,
    purchaseHistory: []
  },
  profile: defaultProfile
};

function hasConfirmedTrialBooking(bookings: Booking[]): boolean {
  return bookings.some((booking) => booking.status === "confirmed" && booking.bookingMode === "trial");
}

function normalizeCredits(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    return 0;
  }
  return Math.floor(n);
}

function isSamePatientSession(
  a: PatientAppState["session"],
  b: PatientAppState["session"]
): boolean {
  if (!a?.id || !b?.id) {
    return false;
  }
  return String(a.id) === String(b.id);
}

function normalizeStoredBooking(raw: unknown): Booking | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const booking = raw as Partial<Booking> & { id?: unknown; professionalId?: unknown };
  const id =
    typeof booking.id === "string"
      ? booking.id.trim()
      : typeof booking.id === "number"
        ? String(booking.id)
        : "";
  const professionalId =
    typeof booking.professionalId === "string" ? booking.professionalId.trim() : "";
  const startsAt = typeof booking.startsAt === "string" ? booking.startsAt : "";
  const endsAt = typeof booking.endsAt === "string" ? booking.endsAt : "";
  if (!id || !professionalId || !startsAt || !endsAt) {
    return null;
  }
  return {
    id,
    professionalId,
    startsAt,
    endsAt,
    status: booking.status === "cancelled" ? "cancelled" : "confirmed",
    joinUrl: typeof booking.joinUrl === "string" ? booking.joinUrl : "",
    createdAt: typeof booking.createdAt === "string" ? booking.createdAt : new Date().toISOString(),
    patientTimezoneAtBooking:
      typeof booking.patientTimezoneAtBooking === "string" ? booking.patientTimezoneAtBooking : undefined,
    professionalTimezoneAtBooking:
      typeof booking.professionalTimezoneAtBooking === "string"
        ? booking.professionalTimezoneAtBooking
        : undefined,
    bookingMode: booking.bookingMode === "trial" ? "trial" : booking.bookingMode === "credit" ? "credit" : undefined
  };
}

function ephemeralBookingsForMerge(bookings: Booking[]): Booking[] {
  if (import.meta.env.PROD) {
    return [];
  }
  return bookings.filter((booking) => isEphemeralClientBookingId(booking.id));
}

function readPersistedPatientSlice(sessionId: string | undefined): {
  bookings: Booking[];
  subscription: SubscriptionState;
} | null {
  if (!sessionId) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as PatientAppState;
    if (String(parsed.session?.id ?? "") !== String(sessionId)) {
      return null;
    }
    const bookings = Array.isArray(parsed.bookings)
      ? sortBookingsByStartsAtAsc(
          parsed.bookings
            .map(normalizeStoredBooking)
            .filter((booking): booking is Booking => booking !== null)
            .filter((booking) => !import.meta.env.PROD || !isEphemeralClientBookingId(booking.id))
        )
      : [];
    return {
      bookings,
      subscription: {
        ...defaultState.subscription,
        ...parsed.subscription,
        creditsRemaining: normalizeCredits(parsed.subscription?.creditsRemaining),
        creditsTotal: normalizeCredits(parsed.subscription?.creditsTotal),
        purchaseHistory: Array.isArray(parsed.subscription?.purchaseHistory)
          ? parsed.subscription.purchaseHistory
          : []
      }
    };
  } catch {
    return null;
  }
}

function pickRicherSubscription(current: SubscriptionState, baseline: SubscriptionState): SubscriptionState {
  const currentCredits = normalizeCredits(current.creditsRemaining);
  const baselineCredits = normalizeCredits(baseline.creditsRemaining);
  if (baselineCredits > currentCredits) {
    return {
      ...current,
      ...baseline,
      creditsRemaining: baselineCredits,
      creditsTotal: Math.max(
        normalizeCredits(current.creditsTotal),
        normalizeCredits(baseline.creditsTotal),
        baselineCredits
      ),
      purchaseHistory: mergePurchaseHistory(baseline.purchaseHistory, current.purchaseHistory)
    };
  }
  return current;
}

function pickRicherBookings(current: Booking[], baseline: Booking[]): Booking[] {
  if (baseline.length > current.length) {
    return mergeRemoteWithLocalPatientBookings(current, baseline);
  }
  return current;
}

function preventRegressivePatientPortalPersist(
  incoming: Omit<PatientAppState, "googleCalendarConnected">,
  existingRaw: string | null
): Omit<PatientAppState, "googleCalendarConnected"> {
  if (!existingRaw) {
    return incoming;
  }
  try {
    const existing = JSON.parse(existingRaw) as PatientAppState;
    if (!isSamePatientSession(incoming.session, existing.session)) {
      return incoming;
    }

    const existingBookings = Array.isArray(existing.bookings)
      ? existing.bookings
          .map(normalizeStoredBooking)
          .filter((booking): booking is Booking => booking !== null)
      : [];
    const incomingBookings = Array.isArray(incoming.bookings) ? incoming.bookings : [];

    let next = incoming;

    if (existingBookings.length > 0 && incomingBookings.length === 0) {
      next = {
        ...next,
        bookings: mergeRemoteWithLocalPatientBookings(incomingBookings, existingBookings)
      };
    }

    return next;
  } catch {
    return incoming;
  }
}

function readPersistedPortalStateForUser(userId: string): Partial<PatientAppState> | null {
  const slice = readPersistedPatientSlice(userId);
  if (!slice) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { bookings: slice.bookings, subscription: slice.subscription };
    }
    const parsed = JSON.parse(raw) as PatientAppState;
    if (String(parsed.session?.id ?? "") !== String(userId)) {
      return null;
    }
    return {
      bookings: slice.bookings,
      subscription: slice.subscription,
      trialUsedProfessionalIds: Array.isArray(parsed.trialUsedProfessionalIds)
        ? parsed.trialUsedProfessionalIds.filter((value): value is string => typeof value === "string")
        : [],
      onboardingFinalCompleted:
        typeof parsed.onboardingFinalCompleted === "boolean"
          ? parsed.onboardingFinalCompleted
          : hasConfirmedTrialBooking(slice.bookings),
      therapistSelectionCompleted:
        typeof parsed.therapistSelectionCompleted === "boolean"
          ? parsed.therapistSelectionCompleted
          : Boolean(parsed.assignedProfessionalId) || slice.bookings.length > 0,
      assignedProfessionalId: parsed.assignedProfessionalId ?? null,
      assignedProfessionalName: parsed.assignedProfessionalName ?? null,
      intake: parsed.intake?.completed ? parsed.intake : undefined,
      bookedSlotIds: Array.isArray(parsed.bookedSlotIds)
        ? parsed.bookedSlotIds.filter((value): value is string => typeof value === "string")
        : []
    };
  } catch {
    return { bookings: slice.bookings, subscription: slice.subscription };
  }
}

function mergePurchaseHistory(
  local: SubscriptionState["purchaseHistory"],
  remote: SubscriptionState["purchaseHistory"] | undefined
): SubscriptionState["purchaseHistory"] {
  if (!remote || remote.length === 0) {
    return local;
  }

  const byId = new Map<string, SubscriptionState["purchaseHistory"][number]>();
  for (const item of remote) {
    byId.set(item.id, item);
  }
  for (const item of local) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime()
  );
}

function mergeSubscriptionFromApi(
  current: SubscriptionState,
  latestPackage: {
    id: string;
    name: string;
    remainingCredits: number;
    totalCredits: number;
    purchasedAt: string;
  } | null | undefined,
  recentPackages: SubscriptionState["purchaseHistory"] | undefined
): SubscriptionState {
  const purchaseHistory = mergePurchaseHistory(current.purchaseHistory, recentPackages);
  const currentRemaining = normalizeCredits(current.creditsRemaining);
  const protectCheckoutCredits = isCheckoutCreditProtectionActive();

  if (!latestPackage) {
    /**
     * Server sin paquete = sin créditos — excepto en la ventana post-dLocal:
     * un sync en vuelo puede leer /profiles/me antes del fulfill y pisar a 0
     * el wallet que acabamos de refrescar.
     */
    if (protectCheckoutCredits && currentRemaining > 0) {
      return { ...current, purchaseHistory };
    }
    return {
      packageId: "",
      packageName: "",
      creditsTotal: 0,
      creditsRemaining: 0,
      purchasedAt: "",
      purchaseHistory
    };
  }

  const remoteRemaining = normalizeCredits(latestPackage.remainingCredits);
  const creditsRemaining =
    protectCheckoutCredits ? Math.max(remoteRemaining, currentRemaining) : remoteRemaining;

  return {
    packageId: latestPackage.id,
    packageName: latestPackage.name,
    creditsTotal: Math.max(normalizeCredits(latestPackage.totalCredits), creditsRemaining),
    creditsRemaining,
    purchasedAt: latestPackage.purchasedAt,
    purchaseHistory
  };
}

function loadState(): { state: PatientAppState; storageParseFailed: boolean } {
  restorePatientPortalAfterCalendarOAuth();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: defaultState, storageParseFailed: false };
    }

    const parsed = JSON.parse(raw) as PatientAppState;
    const parsedBookings = Array.isArray(parsed.bookings)
      ? sortBookingsByStartsAtAsc(
          parsed.bookings
            .map(normalizeStoredBooking)
            .filter((booking): booking is Booking => booking !== null)
        )
      : [];
    const inferredOnboardingFinalCompleted =
      typeof (parsed as { onboardingFinalCompleted?: unknown }).onboardingFinalCompleted === "boolean"
        ? Boolean((parsed as { onboardingFinalCompleted?: unknown }).onboardingFinalCompleted)
        : hasConfirmedTrialBooking(parsedBookings);
    const inferredTherapistSelectionCompleted =
      typeof (parsed as { therapistSelectionCompleted?: unknown }).therapistSelectionCompleted === "boolean"
        ? Boolean((parsed as { therapistSelectionCompleted?: unknown }).therapistSelectionCompleted)
        : Boolean(parsed.assignedProfessionalId) || parsedBookings.length > 0;

    const loaded: PatientAppState = {
      ...defaultState,
      ...parsed,
      bookings: parsedBookings,
      language: resolvePatientPortalLanguage((parsed as { language?: unknown }).language),
      patientMarket: (() => {
        const pm = (parsed as { patientMarket?: unknown }).patientMarket;
        return isMarket(pm) ? pm : "AR";
      })(),
      currency: (() => {
        const residency = (() => {
          const raw = (parsed as { profileResidencyCountry?: unknown }).profileResidencyCountry;
          if (typeof raw !== "string") return null;
          const u = raw.trim().toUpperCase();
          return /^[A-Z]{2}$/.test(u) ? u : null;
        })();
        if (residency) {
          const pm = (parsed as { patientMarket?: unknown }).patientMarket;
          const market: Market = isMarket(pm) ? pm : "AR";
          return defaultDisplayCurrencyForPatient({ residencyCountry: residency, market });
        }
        const storedCurrency = (parsed as { currency?: unknown }).currency;
        if (typeof storedCurrency === "string" && isSupportedCurrency(storedCurrency)) {
          return storedCurrency;
        }
        const pm = (parsed as { patientMarket?: unknown }).patientMarket;
        const market: Market = isMarket(pm) ? pm : "AR";
        return defaultDisplayCurrencyForPatient({ market });
      })(),
      profileResidencyCountry: (() => {
        const raw = (parsed as { profileResidencyCountry?: unknown }).profileResidencyCountry;
        if (typeof raw !== "string") return null;
        const u = raw.trim().toUpperCase();
        return /^[A-Z]{2}$/.test(u) ? u : null;
      })(),
      trialUsedProfessionalIds: parsed.trialUsedProfessionalIds ?? [],
      trialRebookAvailable:
        typeof (parsed as { trialRebookAvailable?: unknown }).trialRebookAvailable === "boolean"
          ? Boolean((parsed as { trialRebookAvailable?: unknown }).trialRebookAvailable)
          : false,
      session: parsed.session
        ? {
            ...parsed.session,
            id: String((parsed.session as { id?: unknown }).id ?? ""),
            emailVerified:
              typeof (parsed.session as { emailVerified?: unknown }).emailVerified === "boolean"
                ? Boolean((parsed.session as { emailVerified?: unknown }).emailVerified)
                : true
          }
        : null,
      emailVerificationRequired:
        typeof (parsed as { emailVerificationRequired?: unknown }).emailVerificationRequired === "boolean"
          ? Boolean((parsed as { emailVerificationRequired?: unknown }).emailVerificationRequired)
          : false,
      onboardingFinalCompleted: inferredOnboardingFinalCompleted,
      therapistSelectionCompleted: inferredTherapistSelectionCompleted,
      assignedProfessionalId: parsed.assignedProfessionalId ?? null,
      assignedProfessionalName: parsed.assignedProfessionalName ?? null,
      favoriteProfessionalIds: Array.isArray(parsed.favoriteProfessionalIds)
        ? parsed.favoriteProfessionalIds.filter((value): value is string => typeof value === "string")
        : [],
      subscription: {
        ...defaultState.subscription,
        ...parsed.subscription,
        creditsRemaining: normalizeCredits(parsed.subscription?.creditsRemaining),
        creditsTotal: normalizeCredits(parsed.subscription?.creditsTotal),
        purchaseHistory: Array.isArray(parsed.subscription?.purchaseHistory)
          ? parsed.subscription.purchaseHistory.filter((item): item is PatientAppState["subscription"]["purchaseHistory"][number] => (
            typeof item?.id === "string"
            && typeof item?.name === "string"
            && typeof item?.credits === "number"
            && typeof item?.purchasedAt === "string"
            && (item?.priceCents === undefined || item?.priceCents === null || typeof item?.priceCents === "number")
            && (item?.currency === undefined || item?.currency === null || typeof item?.currency === "string")
          ))
          : []
      },
      profile: {
        ...defaultProfile,
        ...parsed.profile,
        cards: parsed.profile?.cards ?? []
      },
      googleCalendarConnected: (() => {
        const rawId = parsed.session?.id;
        if (rawId == null) {
          return false;
        }
        /** Evita flash del CTA de reconexión si esta pestaña ya supo que Calendar está conectado. */
        const known = peekPatientAuthCalendarConnectedSession(String(rawId));
        return known === true;
      })()
    };
    return { state: loaded, storageParseFailed: false };
  } catch {
    return { state: defaultState, storageParseFailed: true };
  }
}

function saveState(state: PatientAppState): void {
  try {
    const { googleCalendarConnected: _gc, ...persisted } = state;
    void _gc;
    const existingRaw = window.localStorage.getItem(STORAGE_KEY);
    const safe = preventRegressivePatientPortalPersist(persisted, existingRaw);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // quota / private mode
  }
}

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

function readDismissedCalendarPromptUsers(): string[] {
  try {
    const raw = window.localStorage.getItem(CALENDAR_PROMPT_DISMISSED_USERS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

function writeDismissedCalendarPromptUsers(userIds: string[]): void {
  window.localStorage.setItem(CALENDAR_PROMPT_DISMISSED_USERS_KEY, JSON.stringify(Array.from(new Set(userIds))));
}

function defaultProfessionalTitle(language: AppLanguage): string {
  return t(language, {
    es: "Profesional de salud mental",
    en: "Mental health professional",
    pt: "Profissional de saude mental"
  });
}

function mapDirectoryProfessionalToLegacyProfessional(
  item: {
    id: string;
    fullName: string;
    firstName: string;
    lastName: string;
    title: string;
    yearsExperience: number;
    compatibilityBase: number;
    specialization: string | null;
    focusPrimary: string | null;
    languages: string[];
    therapeuticApproach: string | null;
    bio: string | null;
    ratingAverage: number | null;
    reviewsCount: number;
    stripeVerified: boolean;
    sessionPriceUsd: number | null;
    activePatientsCount: number;
    cancellationHours?: number;
    birthCountry?: string | null;
    focusAreas?: string[];
    slots: Array<{ id: string; startsAt: string; endsAt: string }>;
  },
  language: AppLanguage
): Professional {
  const specialtySeeds = [
    item.focusPrimary,
    ...(Array.isArray(item.focusAreas) ? item.focusAreas : []),
    item.specialization
  ].filter((value): value is string => Boolean(value && value.trim().length > 0));
  return {
    id: item.id,
    fullName: item.fullName,
    firstName: item.firstName,
    lastName: item.lastName,
    title: item.title || defaultProfessionalTitle(language),
    yearsExperience: item.yearsExperience,
    compatibility: item.compatibilityBase,
    specialties: specialtySeeds,
    languages: item.languages ?? [],
    approach: item.therapeuticApproach ?? "",
    bio: item.bio ?? "",
    rating: item.ratingAverage ?? 0,
    reviewsCount: item.reviewsCount,
    verified: item.stripeVerified,
    sessionPriceUsd: item.sessionPriceUsd ?? undefined,
    activePatients: item.activePatientsCount,
    introVideoUrl: "",
    slots: item.slots ?? [],
    cancellationHours: item.cancellationHours,
    birthCountry: item.birthCountry ?? null
  };
}

/** Profesional asignado por admin que no entra en el directorio (p. ej. visible=false); slots vacíos — la agenda se pide por API en Reservas. */
function professionalStubFromActiveProfile(
  active: {
    id: string;
    fullName: string;
    firstName?: string;
    lastName?: string;
    email: string;
    photoUrl?: string | null;
  },
  language: AppLanguage
): Professional {
  return {
    id: active.id,
    fullName: active.fullName,
    firstName: active.firstName,
    lastName: active.lastName,
    title: defaultProfessionalTitle(language),
    yearsExperience: 0,
    compatibility: 50,
    specialties: [],
    languages: [],
    approach: "",
    bio: "",
    rating: 0,
    reviewsCount: 0,
    verified: false,
    sessionPriceUsd: undefined,
    activePatients: 0,
    introVideoUrl: "",
    slots: []
  };
}

/** Evita pedir disponibilidad con ids del catálogo demo cuando el directorio real ya cargó (Sesiones / Reservas). */
function pickPreferredProfessionalIds(
  directoryList: Professional[],
  assignedProfessionalId: string | null,
  currentSelectedId: string,
  currentChatProfessionalId: string
): { selectedProfessionalId: string; activeChatProfessionalId: string } {
  const ids = new Set(directoryList.map((p) => p.id));
  if (ids.size === 0) {
    return {
      selectedProfessionalId: currentSelectedId,
      activeChatProfessionalId: currentChatProfessionalId
    };
  }
  const pick = (id: string | null | undefined) => (id && ids.has(id) ? id : null);
  // No caer en directoryList[0]: eso mostraba un profesional ajeno (p. ej. Emma Collins del seed)
  // hasta que llegaba la asignación real del paciente.
  const selected = pick(assignedProfessionalId) ?? pick(currentSelectedId) ?? currentSelectedId;
  const chat = pick(currentChatProfessionalId) ?? pick(assignedProfessionalId) ?? selected;
  return { selectedProfessionalId: selected, activeChatProfessionalId: chat };
}

export function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const skipPersistUntilHydratedRef = useRef(false);
  const [state, setState] = useState<PatientAppState>(() => {
    const initial = loadState();
    skipPersistUntilHydratedRef.current = initial.storageParseFailed;
    return initial.state;
  });
  const [showCalendarOnboarding, setShowCalendarOnboarding] = useState(false);
  const [calendarOnboardingLoading, setCalendarOnboardingLoading] = useState(false);
  const [calendarOnboardingError, setCalendarOnboardingError] = useState("");
  const [calendarPromptDismissedUserIds, setCalendarPromptDismissedUserIds] = useState<string[]>(() => readDismissedCalendarPromptUsers());
  const [professionalDirectory, setProfessionalDirectory] = useState<Professional[]>(() => initialProfessionalDirectory());
  const [professionalPhotoMap, setProfessionalPhotoMap] = useState<Record<string, string>>(() => initialProfessionalPhotoMap());
  const [profileSyncReady, setProfileSyncReady] = useState(false);
  const profileSyncReadyRef = useRef(profileSyncReady);
  profileSyncReadyRef.current = profileSyncReady;
  /** GET /auth/me ya devolvió `googleCalendarConnected` en este login (evita CTA fantasma al refresh). */
  const [patientAuthCalendarSynced, setPatientAuthCalendarSynced] = useState(false);
  /**
   * Modo seleccionado por el paciente para hacer el intake.
   * - `classic`: wizard tradicional paso a paso (por defecto tras verificar email).
   * - `chat`: conversación con Maca (desde el paso intro o retomando sesión activa).
   * Solo aplica cuando el paciente todavía no completó el intake.
   */
  const [intakeMethod, setIntakeMethod] = useState<"classic" | "chat">("classic");
  /** Sesión activa del chat detectada al entrar; nos permite "retomar" sin pasar por el chooser. */
  const [activeChatSession, setActiveChatSession] = useState<IntakeChatSessionDto | null>(null);
  /** `true` cuando ya hicimos el lookup de sesión activa (evita parpadear el chooser durante el fetch). */
  const [chatSessionLookupDone, setChatSessionLookupDone] = useState(false);
  const { flags: publicFeatures } = usePublicFeatures();
  const { fxRates } = useDisplayFxRates(state.currency);
  /**
   * Cada incremento invalida el lote de `syncFromApi` en vuelo (p. ej. verificación de email completada).
   * Así una respuesta vieja de GET /me no pisa estado ya actualizado.
   * Solo ref (no estado): si el epoch vive en `useState`, cada bump re-dispara el efecto de sync y
   * puede encadenar ráfagas a /profiles/me + /auth/me cuando hay muchos resyncs (p. ej. visibility).
   */
  const portalSyncEpochRef = useRef(0);
  /** `true` = saltear throttle (email verificado, otra pestaña, etc.). Devuelve una promesa que resuelve al terminar el batch forzado. */
  const schedulePortalSyncRef = useRef<(force?: boolean) => Promise<void> | void>(() => {});

  /**
   * Clave estable por sesión: evita que `id` número vs string u oscilaciones en token
   * re-disparen el efecto de sync en bucle (ráfagas a /profiles/me + /auth/me).
   */
  const portalLoginKey = useMemo(() => {
    const rawId = state.session?.id;
    const tok = state.authToken;
    if (rawId == null || tok == null) {
      return null;
    }
    const id = String(rawId).trim();
    const token = String(tok).trim();
    if (id.length === 0 || token.length === 0) {
      return null;
    }
    return `${id}::${token}`;
  }, [state.session?.id, state.authToken]);

  const requestPortalResync = useCallback((): Promise<void> => {
    portalSyncEpochRef.current += 1;
    return Promise.resolve(schedulePortalSyncRef.current(true));
  }, []);

  /** Descarta un portal-sync en vuelo (p. ej. al volver de dLocal) sin disparar otro batch todavía. */
  const invalidatePortalSync = useCallback(() => {
    portalSyncEpochRef.current += 1;
  }, []);

  const openPatientGoogleCalendarFromDashboard = useCallback(() => {
    const uid = state.session?.id != null ? String(state.session.id).trim() : "";
    if (uid.length === 0) {
      return;
    }
    setCalendarPromptDismissedUserIds((prev) => {
      const next = prev.filter((id) => id !== uid);
      writeDismissedCalendarPromptUsers(next);
      return next;
    });
    setCalendarOfferContext("post-login");
    setShowCalendarOnboarding(true);
  }, [state.session?.id]);

  const sessionTimezone = useMemo(() => detectBrowserTimezone(), []);
  const isVerifyEmailRoute = useMemo(() => location.pathname === "/verify-email", [location.pathname]);
  const isForgotPasswordRoute = useMemo(() => location.pathname === "/forgot-password", [location.pathname]);
  const isResetPasswordRoute = useMemo(() => location.pathname === "/reset-password", [location.pathname]);

  useEffect(() => {
    if (skipPersistUntilHydratedRef.current) {
      skipPersistUntilHydratedRef.current = false;
      return;
    }
    saveState(state);
  }, [state]);

  useEffect(() => {
    setPatientApiUnauthorizedHandler(() => {
      clearPostTrialCalendarPending();
      clearCalendarOfferContext();
      setProfileSyncReady(false);
      setProfessionalDirectory(initialProfessionalDirectory());
      setProfessionalPhotoMap(initialProfessionalPhotoMap());
      setShowCalendarOnboarding(false);
      setCalendarOnboardingLoading(false);
      setCalendarOnboardingError("");
      setState((current) => ({
        ...defaultState,
        language: current.language,
        currency: current.currency,
        patientMarket: current.patientMarket,
        profile: {
          ...defaultProfile,
          timezone: current.profile.timezone
        }
      }));
      navigate("/", { replace: true });
    });
    return () => {
      setPatientApiUnauthorizedHandler(undefined);
    };
  }, [navigate]);

  const updateState = useCallback((updater: (current: PatientAppState) => PatientAppState) => {
    setState((current) => updater(current));
  }, []);

  /**
   * Tras GET /verify-email: el servidor devuelve JWT (igual que login). Si llega acá con token,
   * abrimos sesión en esta pestaña y vamos a / → el portal envía al onboarding si corresponde.
   * Si solo había sesión ya cargada: actualizamos emailVerified; si no hay sesión ni token (caso raro): login con aviso.
   */
  const handleEmailLinkVerificationComplete = useCallback(
    (payload?: PatientVerifyEmailCompletePayload) => {
      if (payload?.token && payload.user.role === "PATIENT") {
        setProfileSyncReady(false);
        setProfessionalDirectory(initialProfessionalDirectory());
        setProfessionalPhotoMap(initialProfessionalPhotoMap());
        setShowCalendarOnboarding(false);
        setCalendarOnboardingLoading(false);
        const verifyUid = String(payload.user.id).trim();
        const nextDismissedVerify =
          verifyUid.length > 0
            ? readDismissedCalendarPromptUsers().filter((id) => id !== verifyUid)
            : readDismissedCalendarPromptUsers();
        writeDismissedCalendarPromptUsers(nextDismissedVerify);
        setCalendarPromptDismissedUserIds(nextDismissedVerify);
        flushSync(() => {
          setState((current) => ({
            ...defaultState,
            language: current.language,
            currency: current.currency,
            patientMarket: current.patientMarket,
            profileResidencyCountry: current.profileResidencyCountry,
            profile: {
              ...defaultProfile,
              timezone: sessionTimezone
            },
            session: {
              id: payload.user.id,
              fullName: payload.user.fullName,
              firstName: payload.user.firstName,
              lastName: payload.user.lastName,
              email: payload.user.email,
              emailVerified: payload.user.emailVerified,
              avatarUrl: payload.user.avatarUrl ?? null
            },
            authToken: payload.token,
            emailVerificationRequired: payload.emailVerificationRequired
          }));
        });
        requestPortalResync();
        navigate("/", { replace: true });
        return;
      }

      const hadSessionRef = { current: false };
      flushSync(() => {
        setState((current) => {
          if (current.session) {
            hadSessionRef.current = true;
            return {
              ...current,
              session: { ...current.session, emailVerified: true }
            };
          }
          return current;
        });
      });
      requestPortalResync();
      navigate(hadSessionRef.current ? "/" : "/?email_verified=1", { replace: true });
    },
    [navigate, requestPortalResync, sessionTimezone]
  );

  /**
   * Otra pestaña guardó estado en localStorage (p. ej. verificación de email con JWT nuevo).
   * Además de marcar emailVerified, hay que **tomar el mismo token/sesión** que guardó la otra pestaña;
   * si no, esta pestaña sigue con JWT viejo o sin token y el portal nunca deja «Cargando…» / no llega al onboarding.
   */
  useEffect(() => {
    function handleStorageEvent(event: StorageEvent) {
      if (event.key !== STORAGE_KEY || typeof event.newValue !== "string") {
        return;
      }
      let parsed: PatientAppState;
      try {
        parsed = JSON.parse(event.newValue) as PatientAppState;
      } catch {
        return;
      }
      const remote = parsed.session;
      if (!remote?.id || remote.emailVerified !== true) {
        return;
      }
      flushSync(() => {
        setState((current) => {
          if (!current.session || String(current.session.id) !== String(remote.id)) {
            return current;
          }
          if (current.session.emailVerified) {
            return current;
          }
          const remoteToken =
            typeof parsed.authToken === "string" && parsed.authToken.trim().length > 0
              ? parsed.authToken
              : null;
          const mergedSession =
            parsed.session && String(parsed.session.id) === String(remote.id)
              ? { ...current.session, ...parsed.session, emailVerified: true }
              : { ...current.session, emailVerified: true };
          return {
            ...current,
            authToken: remoteToken ?? current.authToken,
            session: mergedSession,
            emailVerificationRequired:
              typeof parsed.emailVerificationRequired === "boolean"
                ? parsed.emailVerificationRequired
                : current.emailVerificationRequired
          };
        });
      });
      requestPortalResync();
    }

    window.addEventListener("storage", handleStorageEvent);
    return () => window.removeEventListener("storage", handleStorageEvent);
  }, [requestPortalResync]);

  /** Volvés a la pestaña donde seguía «revisá tu correo»: un resync trae /me autoritativo. */
  useEffect(() => {
    if (
      location.pathname !== "/verify-email-required"
      || !state.session?.id
      || state.session.emailVerified
      || !state.authToken
    ) {
      return;
    }

    let lastVisibilityResyncAt = 0;

    function onVisibility() {
      if (document.visibilityState !== "visible") {
        return;
      }
      const now = Date.now();
      if (now - lastVisibilityResyncAt < 2000) {
        return;
      }
      lastVisibilityResyncAt = now;
      requestPortalResync();
    }

    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [
    location.pathname,
    requestPortalResync,
    state.authToken,
    state.session?.emailVerified,
    state.session?.id
  ]);

  const sessionId = state.session?.id;

  const portalSyncThrottleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const portalSyncLastBatchAtRef = useRef(0);

  const portalSyncDepsRef = useRef({
    sessionId: undefined as string | undefined,
    authToken: null as string | null,
    language: "es" as AppLanguage
  });
  portalSyncDepsRef.current = {
    sessionId: sessionId == null ? undefined : String(sessionId),
    authToken: state.authToken,
    language: state.language
  };

  const portalSyncMutexRef = useRef<{
    inFlight: boolean;
    rerun: boolean;
    /** Si un force llega mientras hay sync en vuelo, el rerun debe pedir lote fresco (post-checkout). */
    forceFreshNext: boolean;
    current: Promise<void> | null;
  }>({
    inFlight: false,
    rerun: false,
    forceFreshNext: false,
    current: null
  });
  /**
   * Reintentos del sync del portal. Antes, cualquier rechazo (incluido 429) re-disparaba
   * `schedulePortalSync(true)` a los 1.5s → el rate-limit nunca bajaba y la consola explotaba.
   */
  const portalSyncRetryRef = useRef<{
    consecutiveFailures: number;
    cooldownUntil: number;
    timer: ReturnType<typeof setTimeout> | null;
  }>({ consecutiveFailures: 0, cooldownUntil: 0, timer: null });
  /** Evita GET /matching duplicado al montar; solo refetch de directorio cuando el usuario cambia idioma. */
  const portalLanguageBootstrapRef = useRef(false);

  /**
   * En logout (o reset a defaultState) volvemos al formulario y descartamos cualquier
   * sesión activa de chat detectada para el usuario anterior — así un nuevo login
   * no hereda la elección "chat" o una sesión que no le corresponde.
   */
  useEffect(() => {
    if (!state.session) {
      setIntakeMethod("classic");
      setActiveChatSession(null);
      setChatSessionLookupDone(false);
    }
  }, [state.session]);

  /**
   * Lookup de sesión activa del intake-chat. Se dispara solo cuando:
   *  - el usuario está autenticado
   *  - el intake todavía no fue completado
   *  - el feature flag `intakeChatEnabled` está ON
   *  - no hicimos el lookup en este montaje (`chatSessionLookupDone === false`).
   *
   * Si encontramos una sesión activa, ponemos `intakeMethod = "chat"` para retomar
   * directamente la conversación con Maca desde el paso intro o al retomar.
   */
  useEffect(() => {
    if (!state.authToken || !sessionId) return;
    if (state.intake?.completed) return;
    if (!publicFeatures.intakeChatEnabled) {
      // Sin feature flag: nada para lookupear; ramificación irá siempre al wizard.
      if (!chatSessionLookupDone) setChatSessionLookupDone(true);
      return;
    }
    if (chatSessionLookupDone) return;

    let cancelled = false;
    const token = state.authToken;
    (async () => {
      try {
        const active = await fetchActiveIntakeChatSession(token);
        if (cancelled) return;
        setActiveChatSession(active);
        if (active) {
          setIntakeMethod("chat");
        }
      } catch (err) {
        // No bloqueamos el flujo: si falla, el paciente sigue con el formulario.
        console.warn("[intake-chat] lookup falló:", err instanceof Error ? err.message : err);
      } finally {
        if (!cancelled) setChatSessionLookupDone(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [state.authToken, sessionId, state.intake?.completed, publicFeatures.intakeChatEnabled, chatSessionLookupDone]);

  const shouldOfferCalendarOnboardingBeforeMatching = useMemo(
    () =>
      Boolean(
        state.intake?.completed
        && !state.intake?.riskBlocked
        && !state.therapistSelectionCompleted
        && state.bookings.length === 0
        && state.subscription.purchaseHistory.length === 0
        && !state.googleCalendarConnected
      ),
    [
      state.intake?.completed,
      state.intake?.riskBlocked,
      state.therapistSelectionCompleted,
      state.bookings.length,
      state.subscription.purchaseHistory.length,
      state.googleCalendarConnected
    ]
  );

  /**
   * Recuperación (F5): evita un frame de MainPortal entre intake completado y pantalla de Calendar.
   * Espera sync de Calendar: si abrimos antes, `googleCalendarConnected` llega true y el cierre
   * reabría el modal en loop (pantalla en blanco / Maximum update depth).
   */
  useLayoutEffect(() => {
    if (!sessionId || !state.authToken || !profileSyncReady || !patientAuthCalendarSynced) {
      return;
    }
    if (!shouldOfferCalendarOnboardingBeforeMatching) {
      return;
    }
    if (calendarPromptDismissedUserIds.includes(sessionId)) {
      return;
    }
    if (showCalendarOnboarding) {
      return;
    }
    setCalendarOfferContext("pre-matching");
    setShowCalendarOnboarding(true);
  }, [
    sessionId,
    state.authToken,
    profileSyncReady,
    patientAuthCalendarSynced,
    shouldOfferCalendarOnboardingBeforeMatching,
    calendarPromptDismissedUserIds,
    showCalendarOnboarding
  ]);

  /** Tras confirmar sesión de prueba: ofrecer Google Calendar si aún no está conectado (flag en GET /me, sin polling extra). */
  useEffect(() => {
    if (!sessionId || !state.authToken || !profileSyncReady) {
      return;
    }
    if (showCalendarOnboarding) {
      return;
    }
    if (calendarPromptDismissedUserIds.includes(sessionId)) {
      clearPostTrialCalendarPending();
      return;
    }

    let pending = false;
    try {
      pending = window.sessionStorage.getItem(POST_TRIAL_CALENDAR_PENDING_SESSION_KEY) === sessionId;
    } catch {
      return;
    }
    if (!pending) {
      return;
    }

    if (state.googleCalendarConnected) {
      clearPostTrialCalendarPending();
      return;
    }

    setCalendarOfferContext("post-trial");
    setShowCalendarOnboarding(true);
  }, [
    sessionId,
    state.authToken,
    profileSyncReady,
    showCalendarOnboarding,
    calendarPromptDismissedUserIds,
    state.googleCalendarConnected
  ]);

  /**
   * Post-login: si el paciente ya pasó matching y NO tiene Calendar conectado,
   * ofrecer el modal. No bloquear usuarios que aún deben elegir profesional
   * (p. ej. tras reconcile sin compras/reservas): matching primero.
   */
  useEffect(() => {
    if (!sessionId || !state.authToken || !profileSyncReady) {
      return;
    }
    if (showCalendarOnboarding) {
      return;
    }
    if (state.googleCalendarConnected) {
      return;
    }
    if (calendarPromptDismissedUserIds.includes(sessionId)) {
      return;
    }
    if (!state.therapistSelectionCompleted) {
      return;
    }
    if (!state.intake?.completed || state.intake?.riskBlocked) {
      /** Si el intake no está completo, el wizard tiene prioridad; el calendar va después. */
      return;
    }
    /** Evitar disparar el modal mientras se está navegando el callback OAuth. */
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("calendar_sync")) {
        return;
      }
    } catch {
      // ignore
    }
    setCalendarOfferContext("post-login");
    setShowCalendarOnboarding(true);
  }, [
    sessionId,
    state.authToken,
    profileSyncReady,
    showCalendarOnboarding,
    calendarPromptDismissedUserIds,
    state.googleCalendarConnected,
    state.therapistSelectionCompleted,
    state.intake?.completed,
    state.intake?.riskBlocked
  ]);

  const handleConnectCalendarFromOnboarding = async () => {
    if (!state.authToken) {
      return;
    }

    setCalendarOnboardingLoading(true);
    setCalendarOnboardingError("");
    try {
      try {
        window.sessionStorage.setItem(
          CALENDAR_OAUTH_LOCAL_STORAGE_BACKUP_KEY,
          window.localStorage.getItem(STORAGE_KEY) ?? ""
        );
      } catch {
        // ignore
      }
      /** Tras intake / login / trial: volver siempre a home (no a /profile). */
      const response = await apiRequest<{ authUrl: string }>(
        "/api/auth/google/calendar/connect",
        {
          method: "POST",
          body: JSON.stringify({
            returnPath: "/",
            clientOrigin: window.location.origin,
            language: state.language
          })
        },
        state.authToken
      );
      window.location.href = response.authUrl;
    } catch (error) {
      console.error("Could not start patient calendar onboarding OAuth", error);
      const raw = error instanceof Error ? error.message : "";
      const notConfigured =
        /not configured/i.test(raw) || /GOOGLE_CALENDAR_OAUTH_NOT_CONFIGURED/i.test(raw);
      setCalendarOnboardingError(
        friendlyCalendarOnboardingMessage(state.language, { raw, notConfigured })
      );
    } finally {
      setCalendarOnboardingLoading(false);
    }
  };

  useEffect(() => {
    setPatientAuthCalendarSynced(false);
    if (!portalLoginKey) {
      if (portalSyncThrottleTimerRef.current) {
        clearTimeout(portalSyncThrottleTimerRef.current);
        portalSyncThrottleTimerRef.current = null;
      }
      portalSyncLastBatchAtRef.current = 0;
      setProfileSyncReady(false);
      setProfessionalDirectory(initialProfessionalDirectory());
      setProfessionalPhotoMap(initialProfessionalPhotoMap());
      return;
    }

    /**
     * No bajar `profileSyncReady` en cada sync del mismo login: desmontaba todo el portal (parpadeo).
     * Un solo sync en vuelo; si llegan más disparos (deps), se encola `rerun` con deps al día (ref).
     * Evita ráfagas paralelas a /profiles/me + /bookings/mine + /auth/me.
     * Throttle entre lotes (salvo `force`) corta bucles si el efecto se re-dispara más rápido que ~1s.
     */
    const clearPortalSyncRetryTimer = () => {
      if (portalSyncRetryRef.current.timer) {
        clearTimeout(portalSyncRetryRef.current.timer);
        portalSyncRetryRef.current.timer = null;
      }
    };

    const isRateLimitFailure = (reason: unknown): boolean => {
      const msg = reason instanceof Error ? reason.message : String(reason ?? "");
      return /Too many requests|TOO_MANY_REQUESTS|\b429\b/i.test(msg);
    };

    /**
     * Reintento controlado tras un sync fallido.
     * - Si el perfil ya cargó una vez, no martillamos el API: el portal puede seguir con datos viejos.
     * - Ante 429 esperamos la ventana del rate-limit (~60s), no 1.5s.
     * - Tope de reintentos automáticos para no llenar la consola.
     */
    const scheduleFailedPortalSyncRetry = (input: {
      rateLimited: boolean;
      profileAlreadyReady: boolean;
    }) => {
      const retry = portalSyncRetryRef.current;

      if (input.rateLimited) {
        // Aunque el perfil ya esté listo, marcamos cooldown para que visibility/resync
        // no sigan golpeando el rate-limit.
        retry.cooldownUntil = Date.now() + 60_000;
        if (input.profileAlreadyReady) {
          return;
        }
      } else if (input.profileAlreadyReady) {
        return;
      }

      retry.consecutiveFailures += 1;

      // Nunca abandonamos si el spinner sigue visible: después del tope solo espaciamos más.
      const delayMs = input.rateLimited
        ? 60_000
        : retry.consecutiveFailures > 4
          ? 15_000
          : Math.min(30_000, 1500 * 2 ** Math.max(0, retry.consecutiveFailures - 1));
      retry.cooldownUntil = Date.now() + delayMs;
      clearPortalSyncRetryTimer();
      // Prefer setTimeout over window.setTimeout so the type matches ReturnType<typeof setTimeout> under @types/node (Vercel tsc).
      retry.timer = setTimeout(() => {
        portalSyncRetryRef.current.timer = null;
        portalSyncRetryRef.current.cooldownUntil = 0;
        schedulePortalSyncRef.current?.(true);
      }, delayMs);
    };

    const runSyncFromApi = async (opts?: { forceFresh?: boolean }) => {
      const batchEpoch = portalSyncEpochRef.current;
      const { sessionId: sid, authToken: tokenFromRef, language: languageSnapshot } = portalSyncDepsRef.current;
      const tokenSnapshot = tokenFromRef ?? undefined;
      let attemptedSync = false;
      try {
        if (!sid || !tokenSnapshot) {
          return;
        }
        attemptedSync = true;
        try {
        const { profileResult, bookingsResult, authResult } = await fetchPatientPortalCoreSyncShared({
          token: tokenSnapshot,
          epoch: batchEpoch,
          forceFresh: Boolean(opts?.forceFresh)
        });

        if (batchEpoch !== portalSyncEpochRef.current) {
          return;
        }

        const profileResponse = profileResult.status === "fulfilled" ? profileResult.value : null;
        const bookingsResponse = bookingsResult.status === "fulfilled" ? bookingsResult.value : null;
        const authResponse = authResult.status === "fulfilled" ? authResult.value : null;

        let mergedPhotos: Record<string, string> = { ...initialProfessionalPhotoMap() };
        let directoryListForClamp: Professional[] | null = null;

        // Stub inmediato si ya hay profesional asignado; el matching completo llega en background.
        if (profileResponse?.profile?.activeProfessional?.id) {
          const stubOnly = [
            professionalStubFromActiveProfile(profileResponse.profile.activeProfessional, languageSnapshot)
          ];
          directoryListForClamp = stubOnly;
          setProfessionalDirectory((current) => (current.length > 0 ? current : stubOnly));
        }

        const activePro = profileResponse?.profile?.activeProfessional;
        if (activePro?.id) {
          const resolvedActive = resolvePublicAssetUrl(activePro.photoUrl);
          if (resolvedActive) {
            mergedPhotos[activePro.id] = resolvedActive;
          }
        }

        setProfessionalPhotoMap((current) => ({ ...mergedPhotos, ...current }));

        const latestPackage = profileResponse?.profile?.latestPackage ?? null;
        const remoteAssignedProfessional = profileResponse?.profile?.activeProfessional ?? null;

        const bookingsFromApi: Booking[] = (bookingsResponse?.bookings ?? [])
          .map((booking) => mapBookingFromMineApi(booking))
          .filter((booking): booking is Booking => booking !== null);

        setState((current) => {
          const liveSid = portalSyncDepsRef.current.sessionId;
          if (!current.session || !liveSid || String(current.session.id) !== String(liveSid)) {
            return current;
          }

          const persistedSlice = readPersistedPatientSlice(liveSid);
          const subscriptionBaseline = persistedSlice
            ? pickRicherSubscription(current.subscription, persistedSlice.subscription)
            : current.subscription;
          const bookingsBaseline = persistedSlice
            ? pickRicherBookings(current.bookings, persistedSlice.bookings)
            : current.bookings;

          const localOnlyBookings = ephemeralBookingsForMerge(bookingsBaseline);

          const syncedBookings = bookingsResponse
            ? mergeRemoteWithLocalPatientBookings(bookingsFromApi, localOnlyBookings)
            : bookingsBaseline;

          const hasRemoteConfirmedTrialBooking = hasConfirmedTrialBooking(syncedBookings);
          /**
           * Señales server-side de que el matching/onboarding final ya ocurrió.
           * Incluye profesional activo: tras reconcile (sin compras/reservas) no hay
           * que volver a /.
           */
          const hasRemoteOnboardingCompletionSignal =
            hasRemoteConfirmedTrialBooking
            || syncedBookings.length > 0
            || Boolean(latestPackage)
            || Boolean(remoteAssignedProfessional?.id);

          /**
           * Intake recién completado (ventana corta): no saltar matching solo por
           * asignación admin/SystemConfig. Si el intake es viejo (p. ej. tras un
           * reconcile que borró compras/reservas), sí respetar el profesional activo.
           * Usar la fecha del API en este mismo sync (current.intake suele estar vacío
           * en un login fresco y bloqueaba incorrectamente la asignación remota).
           */
          const intakeCompletedAtRaw =
            profileResponse?.profile?.intakeCompletedAt ?? current.intake?.completedAt ?? null;
          const intakeCompletedAtMs = intakeCompletedAtRaw
            ? Date.parse(String(intakeCompletedAtRaw))
            : Number.NaN;
          const intakeSettledForMatching =
            Number.isFinite(intakeCompletedAtMs)
            && Date.now() - intakeCompletedAtMs > 10 * 60 * 1000;

          const gateMatchingFromApiAssignment =
            !current.onboardingFinalCompleted
            && !hasRemoteOnboardingCompletionSignal
            && syncedBookings.length === 0
            && !latestPackage
            && !intakeSettledForMatching;

          const therapistSelectionCompletedMerged = gateMatchingFromApiAssignment
            ? current.therapistSelectionCompleted
            : current.therapistSelectionCompleted
              || Boolean(remoteAssignedProfessional)
              || syncedBookings.length > 0;

          const assignedProfessionalIdMerged =
            remoteAssignedProfessional?.id ?? current.assignedProfessionalId;

          const assignedProfessionalNameMerged = (() => {
            if (!remoteAssignedProfessional) {
              return current.assignedProfessionalName;
            }
            const joined = joinFirstLastToFullName(
              remoteAssignedProfessional.firstName ?? "",
              remoteAssignedProfessional.lastName ?? ""
            ).trim();
            return joined || remoteAssignedProfessional.fullName;
          })();

          const selectionFromApiDirectory =
            directoryListForClamp && directoryListForClamp.length > 0
              ? pickPreferredProfessionalIds(
                  directoryListForClamp,
                  remoteAssignedProfessional?.id ?? null,
                  current.selectedProfessionalId,
                  current.activeChatProfessionalId
                )
              : null;

          return {
            ...current,
            onboardingFinalCompleted:
              current.onboardingFinalCompleted
              || hasRemoteOnboardingCompletionSignal,
            therapistSelectionCompleted: therapistSelectionCompletedMerged,
            assignedProfessionalId: assignedProfessionalIdMerged,
            assignedProfessionalName: assignedProfessionalNameMerged,
            selectedProfessionalId:
              selectionFromApiDirectory?.selectedProfessionalId
              ?? (remoteAssignedProfessional
                ? remoteAssignedProfessional.id
                : current.selectedProfessionalId),
            activeChatProfessionalId:
              selectionFromApiDirectory?.activeChatProfessionalId
              ?? (remoteAssignedProfessional
                ? remoteAssignedProfessional.id
                : current.activeChatProfessionalId),
            patientMarket: (() => {
              const m = profileResponse?.profile?.market;
              return isMarket(m) ? m : "AR";
            })(),
            profileResidencyCountry: (() => {
              const rc = profileResponse?.profile?.residencyCountry;
              if (rc === null || rc === undefined) {
                return current.profileResidencyCountry;
              }
              if (typeof rc !== "string") {
                return current.profileResidencyCountry;
              }
              const u = rc.trim().toUpperCase();
              return /^[A-Z]{2}$/.test(u) ? u : current.profileResidencyCountry;
            })(),
            currency: defaultDisplayCurrencyForPatient({
              residencyCountry: (() => {
                const rc = profileResponse?.profile?.residencyCountry;
                if (rc === null || rc === undefined) {
                  return current.profileResidencyCountry;
                }
                if (typeof rc !== "string") {
                  return current.profileResidencyCountry;
                }
                const u = rc.trim().toUpperCase();
                return /^[A-Z]{2}$/.test(u) ? u : current.profileResidencyCountry;
              })(),
              market: (() => {
                const m = profileResponse?.profile?.market;
                return isMarket(m) ? m : current.patientMarket;
              })()
            }),
            profile: {
              ...current.profile,
              timezone: profileResponse?.profile?.timezone ?? current.profile.timezone,
              notificationsEmail:
                typeof profileResponse?.profile?.notificationsEmail === "boolean"
                  ? profileResponse.profile.notificationsEmail
                  : current.profile.notificationsEmail,
              notificationsReminder:
                typeof profileResponse?.profile?.notificationsReminder === "boolean"
                  ? profileResponse.profile.notificationsReminder
                  : current.profile.notificationsReminder
            },
            session: authResponse?.user
              ? sessionUserFromAuthMe(authResponse.user, current.session)
              : current.session,
            emailVerificationRequired:
              typeof authResponse?.emailVerificationRequired === "boolean"
                ? authResponse.emailVerificationRequired
                : current.emailVerificationRequired,
            googleCalendarConnected:
              typeof authResponse?.googleCalendarConnected === "boolean"
                ? authResponse.googleCalendarConnected
                : current.googleCalendarConnected,
            intake: profileResponse?.profile?.intakeCompletedAt
              ? {
                  completed: true,
                  completedAt: profileResponse.profile.intakeCompletedAt,
                  riskLevel: (profileResponse.profile.intakeRiskLevel ?? "low") as RiskLevel,
                  riskBlocked:
                    typeof profileResponse.profile.intakeRiskBlocked === "boolean"
                      ? profileResponse.profile.intakeRiskBlocked
                      : (profileResponse.profile.intakeRiskLevel ?? "low") !== "low",
                  triageDecision: profileResponse.profile.intakeTriageDecision ?? null,
                  answers: current.intake?.answers ?? {}
                }
              : profileResponse
                ? null
                : current.intake,
            subscription: profileResponse
              ? mergeSubscriptionFromApi(
                  subscriptionBaseline,
                  latestPackage,
                  profileResponse.profile?.recentPackages
                )
              : current.subscription,
            trialRebookAvailable:
              typeof profileResponse?.profile?.trialRebookAvailable === "boolean"
                ? profileResponse.profile.trialRebookAvailable
                : current.trialRebookAvailable,
            trialUsedProfessionalIds:
              profileResponse?.profile?.trialRebookAvailable && remoteAssignedProfessional?.id
                ? current.trialUsedProfessionalIds.filter(
                    (id) => id !== remoteAssignedProfessional.id
                  )
                : current.trialUsedProfessionalIds,
            bookings: syncedBookings
          };
        });

        /**
         * Tras conectar Calendar, guardábamos el userId en "dismissed" para no reabrir el modal en bucle.
         * Si el servidor vuelve a `googleCalendarConnected: false` (p. ej. prep staging en cada login),
         * hay que sacar ese dismiss para que el reviewer pueda repetir el flujo OAuth en el mismo navegador.
         */
        if (
          authResponse
          && typeof authResponse.googleCalendarConnected === "boolean"
          && sid
        ) {
          const uid = String(sid).trim();
          if (uid.length > 0) {
            const prevStored = peekPatientAuthCalendarConnectedSession(uid);
            rememberPatientAuthCalendarConnectedSession(uid, authResponse.googleCalendarConnected);
            if (prevStored === true && authResponse.googleCalendarConnected === false) {
              setCalendarPromptDismissedUserIds((ids) => {
                if (!ids.includes(uid)) {
                  return ids;
                }
                const nextIds = ids.filter((id) => id !== uid);
                writeDismissedCalendarPromptUsers(nextIds);
                return nextIds;
              });
            }
          }
        }

        if (profileResult.status === "rejected") {
          if (!isRateLimitFailure(profileResult.reason)) {
            console.error("Could not sync profile from API", profileResult.reason);
          }
        }
        if (bookingsResult.status === "rejected") {
          if (!isRateLimitFailure(bookingsResult.reason)) {
            console.error("Could not sync bookings from API", bookingsResult.reason);
          }
        }
        if (authResult.status === "rejected") {
          if (!isRateLimitFailure(authResult.reason)) {
            console.error("Could not sync auth state from API", authResult.reason);
          }
        } else if (authResponse && sid) {
          setPatientAuthCalendarSynced(true);
        }

        /**
         * Solo desbloquear el shell cuando /profiles/me respondió. Si falló, reintentar
         * con backoff (y freno fuerte ante 429). Si el perfil ya estaba listo, no reintentamos
         * en bucle: eso era lo que llenaba la consola de "Too many requests".
         */
        const deps = portalSyncDepsRef.current;
        const hasAuth =
          Boolean(String(deps.sessionId ?? "").trim()) && Boolean(deps.authToken);
        const stillSameSession =
          Boolean(sid && tokenSnapshot)
          && String(deps.sessionId ?? "") === String(sid)
          && deps.authToken === tokenSnapshot;
        if (hasAuth && stillSameSession && profileResult.status === "fulfilled") {
          portalSyncRetryRef.current.consecutiveFailures = 0;
          portalSyncRetryRef.current.cooldownUntil = 0;
          clearPortalSyncRetryTimer();
          setProfileSyncReady(true);

          // Matching en background: no alarga el spinner del login.
          const directoryEpoch = batchEpoch;
          const directoryToken = tokenSnapshot;
          const directoryLanguage = languageSnapshot;
          const assignedForDirectory = profileResponse?.profile?.activeProfessional ?? null;
          void fetchPatientPortalDirectoryShared({
            token: directoryToken,
            language: directoryLanguage
          })
            .then((professionalDirectoryResponse) => {
              if (directoryEpoch !== portalSyncEpochRef.current) {
                return;
              }
              if (portalSyncDepsRef.current.authToken !== directoryToken) {
                return;
              }
              let directoryList = professionalDirectoryResponse.map((row) =>
                mapDirectoryProfessionalToLegacyProfessional(row, directoryLanguage)
              );
              if (assignedForDirectory?.id && !directoryList.some((p) => p.id === assignedForDirectory.id)) {
                directoryList = [
                  professionalStubFromActiveProfile(assignedForDirectory, directoryLanguage),
                  ...directoryList
                ];
              }
              setProfessionalDirectory(directoryList);
              setProfessionalPhotoMap((current) => {
                const next = { ...current };
                for (const professional of professionalDirectoryResponse) {
                  const resolved = resolvePublicAssetUrl(professional.photoUrl);
                  if (resolved) {
                    next[professional.id] = resolved;
                  }
                }
                return next;
              });
            })
            .catch((error) => {
              if (!isRateLimitFailure(error)) {
                console.error("Could not sync professional directory from API", error);
              }
            });
        } else if (hasAuth && stillSameSession && profileResult.status === "rejected") {
          scheduleFailedPortalSyncRetry({
            rateLimited: isRateLimitFailure(profileResult.reason),
            profileAlreadyReady: profileSyncReadyRef.current
          });
        }
        } catch (error) {
          console.error("Could not sync patient portal from API", error);
          const deps = portalSyncDepsRef.current;
          if (deps.sessionId && deps.authToken) {
            scheduleFailedPortalSyncRetry({
              rateLimited: isRateLimitFailure(error),
              profileAlreadyReady: profileSyncReadyRef.current
            });
          }
        }
      } finally {
        // profileSyncReady se setea arriba solo si /profiles/me cumplió.
      }
    };

    const PORTAL_SYNC_MIN_GAP_MS = 1100;

    const schedulePortalSync = (force = false): Promise<void> | void => {
      if (Date.now() < portalSyncRetryRef.current.cooldownUntil) {
        return;
      }

      const startBatch = (): Promise<void> => {
        if (portalSyncMutexRef.current.inFlight) {
          portalSyncMutexRef.current.rerun = true;
          if (force) {
            portalSyncMutexRef.current.forceFreshNext = true;
          }
          return portalSyncMutexRef.current.current ?? Promise.resolve();
        }

        const runWithRetry = async (): Promise<void> => {
          portalSyncMutexRef.current.inFlight = true;
          let forceFresh = force;
          try {
            do {
              portalSyncMutexRef.current.rerun = false;
              await runSyncFromApi({ forceFresh });
              forceFresh = portalSyncMutexRef.current.forceFreshNext;
              portalSyncMutexRef.current.forceFreshNext = false;
            } while (portalSyncMutexRef.current.rerun);
          } finally {
            portalSyncMutexRef.current.inFlight = false;
            portalSyncMutexRef.current.forceFreshNext = false;
            portalSyncMutexRef.current.current = null;
          }
        };

        const promise = runWithRetry();
        portalSyncMutexRef.current.current = promise;
        return promise;
      };

      if (force) {
        if (portalSyncThrottleTimerRef.current) {
          clearTimeout(portalSyncThrottleTimerRef.current);
          portalSyncThrottleTimerRef.current = null;
        }
        portalSyncLastBatchAtRef.current = Date.now();
        return startBatch();
      }

      const now = Date.now();
      const since = now - portalSyncLastBatchAtRef.current;
      if (since >= PORTAL_SYNC_MIN_GAP_MS || portalSyncLastBatchAtRef.current === 0) {
        portalSyncLastBatchAtRef.current = now;
        startBatch();
        return;
      }

      if (portalSyncThrottleTimerRef.current) {
        return;
      }
      portalSyncThrottleTimerRef.current = setTimeout(() => {
        portalSyncThrottleTimerRef.current = null;
        portalSyncLastBatchAtRef.current = Date.now();
        startBatch();
      }, PORTAL_SYNC_MIN_GAP_MS - since);
    };

    schedulePortalSyncRef.current = schedulePortalSync;
    schedulePortalSync();

    return () => {
      portalSyncEpochRef.current += 1;
      if (portalSyncThrottleTimerRef.current) {
        clearTimeout(portalSyncThrottleTimerRef.current);
        portalSyncThrottleTimerRef.current = null;
      }
      portalSyncLastBatchAtRef.current = 0;
      if (portalSyncRetryRef.current.timer) {
        clearTimeout(portalSyncRetryRef.current.timer);
        portalSyncRetryRef.current.timer = null;
      }
      portalSyncRetryRef.current.consecutiveFailures = 0;
      portalSyncRetryRef.current.cooldownUntil = 0;
    };
  }, [portalLoginKey]);

  /**
   * Post-verificación de email (y similar): al volver desde Gmail/Outlook la pestaña puede
   * quedar congelada o restaurarse desde bfcache sin re-ejecutar efectos; el sync queda colgado
   * y solo "Cargando tu perfil…" hasta un refresh manual. Re-disparamos sync al volver a visible
   * o al `pageshow` persistido (throttle corto para no spamear el API).
   */
  useEffect(() => {
    let lastKickAt = 0;

    function kickPortalSyncIfStuck() {
      if (!portalLoginKey || profileSyncReady) {
        return;
      }
      if (Date.now() < portalSyncRetryRef.current.cooldownUntil) {
        return;
      }
      const now = Date.now();
      if (now - lastKickAt < 2000) {
        return;
      }
      lastKickAt = now;
      requestPortalResync();
    }

    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        kickPortalSyncIfStuck();
      }
    }

    function onVisibility() {
      if (document.visibilityState !== "visible") {
        return;
      }
      kickPortalSyncIfStuck();
    }

    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [portalLoginKey, profileSyncReady, requestPortalResync]);

  useEffect(() => {
    if (!sessionId || !state.authToken) {
      portalLanguageBootstrapRef.current = false;
      return;
    }
    if (!portalLanguageBootstrapRef.current) {
      portalLanguageBootstrapRef.current = true;
      return;
    }
    let cancelled = false;
    void fetchProfessionalDirectory(state.authToken, state.language).then((rows) => {
      if (cancelled) {
        return;
      }
      setProfessionalDirectory(rows.map((row) => mapDirectoryProfessionalToLegacyProfessional(row, state.language)));
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [state.language, sessionId, state.authToken]);

  useEffect(() => {
    if (!sessionId || !state.authToken || !profileSyncReady) {
      return;
    }

    // Después de que el shell ya levantó. No disparamos otro portal-sync completo:
    // eso alargaba el login y, si el API iba justo, alimentaba el rate-limit.
    void syncUserTimezone({
      baseUrl: API_BASE,
      token: state.authToken,
      timezone: sessionTimezone,
      persistPreference: false
    }).catch((error) => {
      console.error("Could not sync patient timezone from session", error);
    });
  }, [sessionId, sessionTimezone, state.authToken, profileSyncReady]);

  useEffect(() => {
    const sessionUserId = state.session?.id;
    if (!sessionUserId) {
      return;
    }

    const query = new URLSearchParams(location.search);
    const calendarSync = query.get("calendar_sync");
    if (!calendarSync) {
      return;
    }

    const callbackUserId = query.get("calendar_user_id");
    const calendarReason = query.get("calendar_reason");
    /** Callback de onboarding (intake/login/trial): home. Solo perfil si el OAuth arrancó desde /profile. */
    const resolveCalendarReturnPath = (ctx: ReturnType<typeof getCalendarOfferContext>): string => {
      if (ctx === "pre-matching" || ctx === "post-trial" || ctx === "post-login") {
        return "/";
      }
      if (location.pathname.startsWith("/profile")) {
        return "/profile";
      }
      return "/";
    };

    const calendarNav = (pathname: string, extraSearch: Record<string, string> | null) => {
      const nextSearch = new URLSearchParams(location.search);
      nextSearch.delete("calendar_sync");
      nextSearch.delete("calendar_user_id");
      nextSearch.delete("calendar_reason");
      if (extraSearch) {
        for (const [k, v] of Object.entries(extraSearch)) {
          nextSearch.set(k, v);
        }
      }
      const qs = nextSearch.toString();
      navigate({ pathname, search: qs ? `?${qs}` : "" }, { replace: true });
    };

    const stripCalendarQueryOnly = () => {
      calendarNav(location.pathname, null);
    };

    // Otro usuario en el mismo navegador: OAuth volvió con un userId distinto al de la sesión actual.
    if (callbackUserId && callbackUserId !== sessionUserId) {
      setShowCalendarOnboarding(false);
      setCalendarOnboardingLoading(false);
      const ctxErr = getCalendarOfferContext();
      clearCalendarOfferContext();
      clearPostTrialCalendarPending();
      calendarNav(resolveCalendarReturnPath(ctxErr), {
        calendar_sync: "error",
        calendar_reason: "session_mismatch"
      });
      return;
    }

    if (calendarSync === "connected" && callbackUserId === sessionUserId) {
      /**
       * No usar `calendarPromptDismissedUserIds` en las deps de este efecto: al actualizar la lista el
       * efecto se vuelve a disparar mientras `location.search` sigue teniendo `calendar_sync=connected`
       * (navigate aún no aplicó), y re-entrar repite setState → Maximum update depth (p. ej. en matching).
       */
      setCalendarPromptDismissedUserIds((current) => {
        if (current.includes(sessionUserId)) {
          return current;
        }
        const nextDismissed = [...current, sessionUserId];
        writeDismissedCalendarPromptUsers(nextDismissed);
        return nextDismissed;
      });
      setShowCalendarOnboarding(false);
      setCalendarOnboardingLoading(false);
      const ctx = getCalendarOfferContext();
      clearCalendarOfferContext();
      clearPostTrialCalendarPending();
      const targetPath = resolveCalendarReturnPath(ctx);
      const meetExtra =
        targetPath === "/" ? ({ meet_hint: "1" } as Record<string, string>) : null;
      calendarNav(targetPath, meetExtra);
      return;
    }

    if (
      (calendarSync === "error" || calendarSync === "cancelled")
      && callbackUserId === sessionUserId
    ) {
      setCalendarOnboardingLoading(false);
      setShowCalendarOnboarding(true);
      setCalendarOnboardingError(
        friendlyCalendarOAuthReturnMessage(state.language, {
          status: calendarSync === "cancelled" ? "cancelled" : "error",
          reason: calendarReason
        })
      );
      stripCalendarQueryOnly();
      return;
    }

    // Params huérfanos o mismatch ya manejado: limpiar la barra de dirección.
    stripCalendarQueryOnly();
  }, [location.pathname, location.search, navigate, state.language, state.session?.id]);

  /** Si el modal de Calendar está abierto y el sync ya trajo `googleCalendarConnected`, cerrar sin GET /calendar/status. */
  useEffect(() => {
    if (!showCalendarOnboarding || !state.authToken || !sessionId) {
      return;
    }
    if (!state.googleCalendarConnected) {
      return;
    }
    /** Marcar dismiss: si no, pre-matching vuelve a abrir el modal → loop con navigate. */
    setCalendarPromptDismissedUserIds((current) => {
      if (current.includes(sessionId)) {
        return current;
      }
      const nextDismissed = [...current, sessionId];
      writeDismissedCalendarPromptUsers(nextDismissed);
      return nextDismissed;
    });
    setShowCalendarOnboarding(false);
    const ctx = getCalendarOfferContext();
    clearCalendarOfferContext();
    clearPostTrialCalendarPending();
    navigate(
      ctx === "post-trial" || ctx === "post-login" ? "/?meet_hint=1" : "/",
      { replace: true }
    );
  }, [showCalendarOnboarding, state.authToken, sessionId, state.googleCalendarConnected, navigate]);

  useEffect(() => {
    if (!state.session || location.pathname === "/verify-email") {
      return;
    }

    const shouldRedirectToVerification = state.emailVerificationRequired && !state.session.emailVerified;
    if (shouldRedirectToVerification && location.pathname !== "/verify-email-required") {
      navigate("/verify-email-required", { replace: true });
      return;
    }

    if (!shouldRedirectToVerification && location.pathname === "/verify-email-required") {
      navigate("/", { replace: true });
    }
  }, [location.pathname, navigate, state.emailVerificationRequired, state.session?.emailVerified, state.session?.id]);

  if (isVerifyEmailRoute) {
    return <VerifyEmailTokenScreen language={state.language} onVerificationComplete={handleEmailLinkVerificationComplete} />;
  }

  if (!state.session && isForgotPasswordRoute) {
    return <PatientForgotPasswordScreen language={state.language} />;
  }

  if (!state.session && isResetPasswordRoute) {
    return <PatientResetPasswordScreen language={state.language} />;
  }

  if (!state.session) {
    return (
      <AuthScreen
        language={state.language}
        onLogin={({ user, token, emailVerificationRequired }) => {
          setProfileSyncReady(false);
          setProfessionalDirectory(initialProfessionalDirectory());
          setProfessionalPhotoMap(initialProfessionalPhotoMap());
          setShowCalendarOnboarding(false);
          setCalendarOnboardingLoading(false);
          /**
           * Cada login nuevo: sacamos a este usuario de la lista "no volver a mostrar Calendar".
           * Así el prep staging (Calendar borrado en servidor en cada login) siempre puede volver a mostrar el modal,
           * aunque sessionStorage no tenga aún el histórico true→false (p. ej. primer deploy o pestaña nueva).
           */
          const uid = String(user.id).trim();
          const nextDismissed =
            uid.length > 0
              ? readDismissedCalendarPromptUsers().filter((id) => id !== uid)
              : readDismissedCalendarPromptUsers();
          writeDismissedCalendarPromptUsers(nextDismissed);
          setCalendarPromptDismissedUserIds(nextDismissed);
          setState((current) => {
            const preserved = readPersistedPortalStateForUser(String(user.id));
            return {
              ...defaultState,
              ...(preserved ?? {}),
              language: current.language,
              currency: current.currency,
              patientMarket: current.patientMarket,
              profileResidencyCountry: current.profileResidencyCountry,
              profile: {
                ...defaultProfile,
                timezone: sessionTimezone
              },
              session: user,
              authToken: token,
              emailVerificationRequired
            };
          });
        }}
      />
    );
  }

  /** Antes de Calendar: verificación de email primero (la URL /verify-email-required ya no queda “tapada” por Calendar). */
  if (state.emailVerificationRequired && !state.session.emailVerified) {
    return (
      <VerifyEmailRequiredScreen
        language={state.language}
        token={state.authToken ?? ""}
        email={state.session.email}
        onLogout={() => {
          if (location.pathname === "/verify-email-required") {
            navigate("/", { replace: true });
          }
          setProfileSyncReady(false);
          setProfessionalDirectory(initialProfessionalDirectory());
          setProfessionalPhotoMap(initialProfessionalPhotoMap());
          setState(defaultState);
        }}
        onVerified={() => {
          setState((current) => {
            if (!current.session) {
              return current;
            }
            return {
              ...current,
              session: { ...current.session, emailVerified: true }
            };
          });
          if (location.pathname === "/verify-email-required") {
            navigate("/", { replace: true });
          }
        }}
      />
    );
  }

  if (showCalendarOnboarding) {
    return (
      <div className="intake-shell calendar-consent-shell">
        <section className="intake-card calendar-consent-card">
          <div className="calendar-consent-header">
            <strong>{t(state.language, { es: "Google Calendar", en: "Google Calendar", pt: "Google Calendar" })}</strong>
          </div>
          <div className="calendar-consent-body">
            <div className="calendar-consent-visual" aria-hidden="true" />
            <h2>
              {t(state.language, {
                es: "Integrá tus sesiones con Google Calendar",
                en: "Connect your sessions to Google Calendar",
                pt: "Integre suas sessoes ao Google Calendar"
              })}
            </h2>
            <p>
              {t(state.language, {
                es: "Mantené tu proceso terapéutico organizado y sin fricciones.",
                en: "Keep your therapeutic process organized and frictionless.",
                pt: "Mantenha seu processo terapeutico organizado e sem atrito."
              })}
            </p>
            <p className="calendar-consent-note">
              {t(state.language, {
                es: "Cada vez que confirmes una sesión, vas a poder añadirla a tu calendario con un solo clic. De esta forma, recibís recordatorios automáticos y tenés toda tu agenda sincronizada en un solo lugar.",
                en: "Each time you confirm a session, you can add it to your calendar in one click. This way, you get automatic reminders and keep your full agenda in one place.",
                pt: "Cada vez que confirmar uma sessão, você poderá adicioná-la ao calendário com um clique. Assim, recebe lembretes automáticos e mantém toda a sua agenda num só lugar."
              })}
            </p>
            <p className="calendar-consent-meet-hint">
              {t(state.language, {
                es: "Al terminar la conexión, en tu panel resaltamos el acceso a la videollamada (Google Meet) de tu próxima sesión para que lo encuentres al instante.",
                en: "After you finish connecting, we highlight your next session’s Google Meet link on your dashboard so you can spot it instantly.",
                pt: "Ao terminar a conexão, destacamos no painel o acesso ao Google Meet da sua próxima sessão para você achar na hora."
              })}
            </p>
            {calendarOnboardingError ? (
              <p className="calendar-consent-error" role="status">
                {calendarOnboardingError}
              </p>
            ) : null}
          </div>
          <div className="button-row calendar-consent-actions">
            <button
              className="primary"
              type="button"
              onClick={() => void handleConnectCalendarFromOnboarding()}
              disabled={calendarOnboardingLoading}
            >
              {calendarOnboardingLoading
                ? t(state.language, { es: "Conectando...", en: "Connecting...", pt: "Conectando..." })
                : t(state.language, { es: "Conectar ahora", en: "Connect now", pt: "Conectar agora" })}
            </button>
            <button
              type="button"
              onClick={() => {
                setCalendarOnboardingError("");
                flushSync(() => {
                  if (state.session?.id) {
                    const nextDismissed = [...calendarPromptDismissedUserIds, state.session.id];
                    writeDismissedCalendarPromptUsers(nextDismissed);
                    setCalendarPromptDismissedUserIds(nextDismissed);
                  }
                  clearCalendarOfferContext();
                  clearPostTrialCalendarPending();
                  setShowCalendarOnboarding(false);
                });
                navigate("/", { replace: true });
              }}
              disabled={calendarOnboardingLoading}
            >
              {t(state.language, { es: "Lo hago después", en: "I'll do it later", pt: "Depois eu faço" })}
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!profileSyncReady) {
    return (
      <div className="intake-shell">
        <MotivarCarePageLoader language={state.language} layout="block" />
      </div>
    );
  }

  if (!state.intake?.completed) {
    /**
     * Aplicación de la respuesta del backend (igual sea wizard clásico o chat IA).
     * Centraliza el side-effect post-intake: market, riskLevel,
     * navegación a calendar/matching, y manejo del caso "intake ya completado".
     */
    const applyIntakeCompletion = (
      response: SubmitIntakeApiResponse,
      answers: Record<string, string>
    ): void => {
      const riskLevel = response.intake.riskLevel as RiskLevel;
      const nextMarket = isMarket(response.market) ? response.market : undefined;
      const nextResidency = (() => {
        const rc = response.residencyCountry;
        if (typeof rc !== "string") {
          return state.profileResidencyCountry;
        }
        const u = rc.trim().toUpperCase();
        return /^[A-Z]{2}$/.test(u) ? u : state.profileResidencyCountry;
      })();

      const sessionUserId = state.session?.id ?? "";
      const offerGoogleCalendarStep =
        riskLevel === "low"
        && sessionUserId.length > 0
        && !calendarPromptDismissedUserIds.includes(sessionUserId)
        && state.bookings.length === 0
        && state.subscription.purchaseHistory.length === 0;

      flushSync(() => {
        setState((current) => ({
          ...current,
          onboardingFinalCompleted: true,
          therapistSelectionCompleted: false,
          assignedProfessionalId: null,
          assignedProfessionalName: null,
          session: current.session ? { ...current.session } : null,
          ...(nextMarket || nextResidency
            ? {
                patientMarket: nextMarket ?? current.patientMarket,
                profileResidencyCountry: nextResidency,
                currency: defaultDisplayCurrencyForPatient({
                  residencyCountry: nextResidency,
                  market: nextMarket ?? current.patientMarket
                })
              }
            : {}),
          intake: {
            completed: true,
            completedAt: response.intake.completedAt,
            riskLevel,
            riskBlocked: riskLevel !== "low",
            triageDecision: riskLevel === "low" ? null : "pending",
            answers
          }
        }));
      });

      if (riskLevel !== "low") {
        navigate("/", { replace: true });
        return;
      }
      if (sessionUserId.length === 0) {
        navigate("/", { replace: true });
        return;
      }

      if (offerGoogleCalendarStep) {
        flushSync(() => {
          setCalendarOfferContext("pre-matching");
          setShowCalendarOnboarding(true);
        });
      } else {
        navigate("/", { replace: true });
      }
    };

    const cleanupAndLogout = () => {
      setProfileSyncReady(false);
      setProfessionalDirectory(initialProfessionalDirectory());
      setProfessionalPhotoMap(initialProfessionalPhotoMap());
      setState(defaultState);
    };

    /**
     * Mientras el lookup de la sesión activa del chat está en vuelo, mostramos un
     * loading neutro: evita parpadear el formulario solo para saltar al chat un
     * instante después cuando hay sesión retomable.
     */
    const intakeChatGateActive =
      publicFeatures.intakeChatEnabled && Boolean(state.authToken) && !chatSessionLookupDone;

    if (intakeChatGateActive) {
      return (
        <div className="intake-shell">
          <MotivarCarePageLoader language={state.language} layout="block" />
        </div>
      );
    }

    if (publicFeatures.intakeChatEnabled && intakeMethod === "chat") {
      return (
        <IntakeChatScreen
          user={state.session}
          language={state.language}
          authToken={state.authToken!}
          initialSession={activeChatSession}
          onSwitchToClassic={() => {
            setIntakeMethod("classic");
          }}
          onCancel={cleanupAndLogout}
          onComplete={async (response) => {
            try {
              applyIntakeCompletion(response, response.answers ?? {});
            } catch (err) {
              if (err instanceof Error && err.message.includes("Intake already completed")) {
                setState((current) => ({
                  ...current,
                  intake: {
                    completed: true,
                    completedAt: new Date().toISOString(),
                    riskLevel: current.intake?.riskLevel ?? "low",
                    riskBlocked: (current.intake?.riskLevel ?? "low") !== "low",
                    triageDecision: current.intake?.triageDecision ?? null,
                    answers: current.intake?.answers ?? {}
                  }
                }));
                return;
              }
              throw err;
            }
          }}
        />
      );
    }

    return (
      <IntakeScreen
        user={state.session}
        language={state.language}
        authToken={state.authToken!}
        profileResidencyCountryIso={state.profileResidencyCountry}
        onChooseMacaChat={
          publicFeatures.intakeChatEnabled
            ? () => {
                setIntakeMethod("chat");
              }
            : undefined
        }
        hasActiveMacaChatSession={Boolean(activeChatSession)}
        onBack={cleanupAndLogout}
        onCancel={cleanupAndLogout}
        onSafetyReferralExit={cleanupAndLogout}
        onComplete={async ({ answers, residencyCountry }) => {
          if (!state.authToken) {
            throw new Error("No se encontró sesión autenticada");
          }

          try {
            const response = await apiRequest<SubmitIntakeApiResponse>(
              "/api/profiles/me/intake",
              {
                method: "POST",
                body: JSON.stringify({ answers, residencyCountry })
              },
              state.authToken
            );
            applyIntakeCompletion(response, answers);
          } catch (requestError) {
            if (requestError instanceof Error && requestError.message.includes("Intake already completed")) {
              setState((current) => ({
                ...current,
                intake: {
                  completed: true,
                  completedAt: new Date().toISOString(),
                  riskLevel: current.intake?.riskLevel ?? "low",
                  riskBlocked: (current.intake?.riskLevel ?? "low") !== "low",
                  triageDecision: current.intake?.triageDecision ?? null,
                  answers: current.intake?.answers ?? {}
                }
              }));
              return;
            }

            throw requestError;
          }
        }}
      />
    );
  }

  const showPatientGoogleCalendarReconnectCta = Boolean(
    state.session?.id &&
      patientAuthCalendarSynced &&
      !state.googleCalendarConnected &&
      calendarPromptDismissedUserIds.includes(String(state.session.id).trim())
  );

  const needsSafetyReferralExit = Boolean(
    state.intake?.completed
    && state.intake.riskLevel !== "low"
    && state.intake.triageDecision !== "approved"
  );

  if (needsSafetyReferralExit) {
    return (
      <SafetyReferralScreen
        language={state.language}
        residencyCountry={state.profileResidencyCountry}
        emailNote={false}
        onExit={() => {
          clearPostTrialCalendarPending();
          clearCalendarOfferContext();
          setProfileSyncReady(false);
          setProfessionalDirectory(initialProfessionalDirectory());
          setProfessionalPhotoMap(initialProfessionalPhotoMap());
          setState(defaultState);
        }}
      />
    );
  }

  return (
    <>
      <MainPortal
        state={state}
        professionalDirectory={professionalDirectory}
        professionalPhotoMap={professionalPhotoMap}
        sessionTimezone={sessionTimezone}
        fxRates={fxRates}
        onStateChange={updateState}
        onRefreshPortalFromApi={requestPortalResync}
        onInvalidatePortalSync={invalidatePortalSync}
        showPatientGoogleCalendarReconnectCta={showPatientGoogleCalendarReconnectCta}
        onOpenPatientGoogleCalendarConnect={openPatientGoogleCalendarFromDashboard}
        onLogout={() => {
          clearPostTrialCalendarPending();
          clearCalendarOfferContext();
          setProfileSyncReady(false);
          setProfessionalDirectory(initialProfessionalDirectory());
          setProfessionalPhotoMap(initialProfessionalPhotoMap());
          setState(defaultState);
        }}
      />
      {/**
       * Chat IA flotante de acompañamiento del tratamiento. Solo se monta en el
       * portal "post-intake" del paciente (no durante el wizard ni la pantalla
       * de email-required) y detrás del feature flag público. El propio FAB es
       * lazy: no llama al backend hasta que el paciente abre el panel.
       */}
      {publicFeatures.treatmentChatEnabled &&
      state.authToken &&
      patientMacaEligible({
        creditsRemaining: state.subscription.creditsRemaining,
        bookings: state.bookings
      }) ? (
        <TreatmentChatFAB authToken={state.authToken} language={state.language} />
      ) : null}
    </>
  );
}
