import { type ChangeEvent, type SyntheticEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  type AppLanguage,
  type DisplayFxRates,
  type LocalizedText,
  type SupportedCurrency,
  textByLanguage
} from "@therapy/i18n-config";
import { SessionDetailModal } from "../../booking/components/SessionDetailModal";
import { friendlyProfileAvatarErrorMessage } from "../lib/friendlyPatientMessages";
import { DiaryPortalToolbarMountProvider } from "../../emotional-diary/context/DiaryPortalToolbarMount";
import { PortalFooter } from "../components/PortalFooter";
import { PortalNavigation } from "../components/PortalNavigation";
import { type LanguageChoice, PortalPreferencesModal } from "../components/PortalPreferencesModal";
import { usePortalNotifications } from "../hooks/usePortalNotifications";
import { usePortalActions } from "../hooks/usePortalActions";
import { usePortalUiState } from "../hooks/usePortalUiState";
import { usePortalNavigation } from "../hooks/usePortalNavigation";
import { useDlocalCheckoutReturn } from "../hooks/useDlocalCheckoutReturn";
import { useTrialCheckoutReturn } from "../hooks/useTrialCheckoutReturn";
import { MotivarCarePageLoader } from "../components/MotivarCarePageLoader";
import { PaymentSuccessModal } from "../../matching/components/PaymentSuccessModal";
import { PortalRoutes } from "./PortalRoutes";
import { findProfessionalById } from "../lib/professionals";
import { armCheckoutCreditProtection } from "../lib/checkoutCreditProtection";
import { readPendingCheckoutDlocalReturn } from "../lib/checkoutDlocalReturn";
import { readPatientHomeVariant, PATIENT_HOME_VARIANT_EVENT, shouldUsePatientHomeMlChrome } from "../../home/lib/patientHomeVariant";
import { useMobilePortal } from "../hooks/useMobilePortal";
import { portalNotificationStore } from "../notifications/portalNotificationStorage";
import { syncPatientNotificationPreferences } from "../services/syncNotificationPreferences";
import { ProfessionalReviewModal } from "../../reviews/components/ProfessionalReviewModal";
import { ProfessionalReviewsModal } from "../../reviews/components/ProfessionalReviewsModal";
import { usePendingProfessionalReview } from "../../reviews/hooks/usePendingProfessionalReview";
import { apiRequest, resolvePublicAssetUrl } from "../services/api";
import { compressPatientAvatarDataUrl, fileToDataUrl } from "../utils/imageAvatar";
import type {
  Booking,
  Message,
  PatientAppState,
  Professional,
  TimeSlot
} from "../types";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

function getUnreadCount(messages: Message[], professionalId?: string): number {
  return messages.filter(
    (message) =>
      message.sender === "professional" &&
      !message.read &&
      (!professionalId || message.professionalId === professionalId)
  ).length;
}

function hasConfirmedTrialBooking(bookings: Booking[]): boolean {
  return bookings.some((booking) => booking.status === "confirmed" && booking.bookingMode === "trial");
}

function currencySymbolOnly(currency: SupportedCurrency): string {
  switch (currency) {
    case "USD":
      return "$";
    case "EUR":
      return "EUR";
    case "GBP":
      return "GBP";
    case "BRL":
      return "R$";
    case "ARS":
      return "$";
    default:
      return currency;
  }
}


function handleImageFallback(event: SyntheticEvent<HTMLImageElement>): void {
  const img = event.currentTarget;
  img.onerror = null;
  img.src = "/images/prof-emma.svg";
}

function handleHeroFallback(event: SyntheticEvent<HTMLImageElement>): void {
  const img = event.currentTarget;
  img.onerror = null;
  img.src = "/images/hero-therapy.svg";
}

export function MainPortal(props: {
  state: PatientAppState;
  professionalDirectory: Professional[];
  professionalPhotoMap: Record<string, string>;
  sessionTimezone: string;
  fxRates?: DisplayFxRates;
  onStateChange: (updater: (current: PatientAppState) => PatientAppState) => void;
  onLogout: () => void;
  onRefreshPortalFromApi?: () => void | Promise<void>;
  /** Invalida un portal-sync en vuelo al volver de dLocal (antes del fulfill). */
  onInvalidatePortalSync?: () => void;
  /** Postergó el modal de Calendar: mostrar CTA en dashboard para volver al flujo OAuth. */
  showPatientGoogleCalendarReconnectCta?: boolean;
  onOpenPatientGoogleCalendarConnect?: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [sessionDetailCancelOpen, setSessionDetailCancelOpen] = useState(false);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  const openBookingDetail = (bookingId: string, options?: { cancel?: boolean }) => {
    setSessionDetailCancelOpen(Boolean(options?.cancel));
    setSelectedBookingId(bookingId);
  };

  const closeBookingDetail = () => {
    setSelectedBookingId("");
    setSessionDetailCancelOpen(false);
  };
  const [browseReviewsProfessionalId, setBrowseReviewsProfessionalId] = useState<string | null>(null);
  const reviewInviteProfessionalId = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return params.get("dejar-opinion")?.trim() || null;
  }, [location.search]);
  const {
    pending: pendingProfessionalReview,
    modalOpen: reviewModalOpen,
    openReviewModal,
    closeReviewModal,
    clearPendingAfterSubmit,
    refreshPending: refreshPendingProfessionalReview
  } = usePendingProfessionalReview(props.state.authToken, {
    targetProfessionalId: reviewInviteProfessionalId
  });
  const pendingReviewNotification = pendingProfessionalReview
    ? {
        professionalId: pendingProfessionalReview.professionalId,
        professionalName: pendingProfessionalReview.professionalName
      }
    : null;
  const {
    remoteUnreadMessagesCount,
    notificationItems,
    notificationsUnreadCount,
    acknowledgeNotificationBadge,
    dismissNotification,
    muteNotificationKind
  } = usePortalNotifications({
    authToken: props.state.authToken,
    language: props.state.language,
    state: props.state,
    professionals: props.professionalDirectory,
    sessionTimezone: props.sessionTimezone,
    showCalendarReconnectCta: Boolean(props.showPatientGoogleCalendarReconnectCta),
    pendingProfessionalReview: pendingReviewNotification
  });
  const disableSessionReminders = useCallback(() => {
    props.onStateChange((current) => {
      if (current.authToken) {
        void syncPatientNotificationPreferences({
          token: current.authToken,
          notificationsEmail: current.profile.notificationsEmail,
          notificationsReminder: false
        }).catch((error) => {
          console.error("Could not disable session reminders", error);
        });
      }
      return {
        ...current,
        profile: {
          ...current.profile,
          notificationsReminder: false
        }
      };
    });
  }, [props.onStateChange]);

  const ui = usePortalUiState({
    navigate,
    onStateChange: props.onStateChange,
    onLogout: props.onLogout,
    assignedProfessionalId: props.state.assignedProfessionalId,
    onOpenBooking: (bookingId: string) => openBookingDetail(bookingId),
    onNotificationsPanelOpen: acknowledgeNotificationBadge,
    onDismissNotification: dismissNotification,
    onOpenProfessionalReview: () => {
      void refreshPendingProfessionalReview().finally(() => {
        openReviewModal();
      });
    }
  });
  const localUnreadMessagesCount = getUnreadCount(props.state.messages);
  const unreadMessagesCount = props.state.authToken
    ? (remoteUnreadMessagesCount ?? localUnreadMessagesCount)
    : localUnreadMessagesCount;
  const favoriteCount = props.state.favoriteProfessionalIds.length;
  const [headerAvatarBusy, setHeaderAvatarBusy] = useState(false);
  const [headerAvatarError, setHeaderAvatarError] = useState("");

  useEffect(() => {
    void refreshPendingProfessionalReview();
  }, [props.state.bookings, refreshPendingProfessionalReview]);

  const handlePatientHeaderAvatarFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      setHeaderAvatarError("");
      if (!file || !props.state.authToken) {
        return;
      }
      if (!file.type.startsWith("image/")) {
        setHeaderAvatarError(
          t(props.state.language, {
            es: "Elegí una imagen (JPG, PNG o WEBP).",
            en: "Choose an image (JPG, PNG, or WEBP).",
            pt: "Escolha uma imagem (JPG, PNG ou WEBP)."
          })
        );
        return;
      }
      if (file.size > 4 * 1024 * 1024) {
        setHeaderAvatarError(
          t(props.state.language, {
            es: "La imagen supera 4 MB.",
            en: "Image exceeds 4 MB.",
            pt: "A imagem supera 4 MB."
          })
        );
        return;
      }
      setHeaderAvatarBusy(true);
      try {
        const raw = await fileToDataUrl(file);
        const compressed = await compressPatientAvatarDataUrl(raw);
        const mePatch = await apiRequest<{ user: { avatarUrl?: string | null } }>(
          "/api/auth/me",
          {
            method: "PATCH",
            body: JSON.stringify({ avatarUrl: compressed })
          },
          props.state.authToken
        );
        const nextUrl = mePatch.user?.avatarUrl ?? compressed;
        props.onStateChange((c) => ({
          ...c,
          session: c.session ? { ...c.session, avatarUrl: nextUrl } : null
        }));
      } catch (requestError) {
        setHeaderAvatarError(friendlyProfileAvatarErrorMessage(requestError, props.state.language));
      } finally {
        setHeaderAvatarBusy(false);
      }
    },
    [props.onStateChange, props.state.authToken, props.state.language]
  );

  const patientHeaderAvatarSrc = useMemo(() => {
    const fromSession = resolvePublicAssetUrl(props.state.session?.avatarUrl);
    if (fromSession) {
      return fromSession;
    }
    const dash = props.state.profile.dashboardPhotoDataUrl?.trim();
    return dash ? dash : null;
  }, [props.state.session?.avatarUrl, props.state.profile.dashboardPhotoDataUrl]);
  /** La elección de profesional vive en la home. El portal no se bloquea en un paso de matching. */
  const shouldLockToTherapistSelection = false;
  const isOnboardingMatchingView = false;
  const isBookTrialView = location.pathname === "/book/trial";
  const isPackageHireView =
    location.pathname === "/sessions" && new URLSearchParams(location.search).get("flow") === "checkout";
  const isMobilePortal = useMobilePortal();
  const [homeVariant, setHomeVariant] = useState(() => readPatientHomeVariant());
  useEffect(() => {
    const sync = () => setHomeVariant(readPatientHomeVariant());
    window.addEventListener(PATIENT_HOME_VARIANT_EVENT, sync);
    return () => window.removeEventListener(PATIENT_HOME_VARIANT_EVENT, sync);
  }, []);
  /** Clásica = chrome clásico 100% (sidebar + header). ML solo con variant next. */
  const homeMlChrome = shouldUsePatientHomeMlChrome({
    isMobilePortal,
    homeVariant,
    pathname: location.pathname
  });
  const hideSidebar = isOnboardingMatchingView || isBookTrialView || isPackageHireView || homeMlChrome;
  /** Hire (lámina 7) fuerza shell sin sidebar aunque /sessions use chrome ML. */
  const packageHireFocus = isPackageHireView;
  const isChatView = location.pathname === "/chat" || location.pathname.startsWith("/chat/");
  const showSiteFooter =
    !isOnboardingMatchingView && !isBookTrialView && !isPackageHireView && !isChatView;
  const needsInitialTherapistSelection =
    !props.state.therapistSelectionCompleted
    && !props.state.assignedProfessionalId?.trim()
    && props.state.bookings.length === 0;
  const stateForDisplay = useMemo(
    () => ({
      ...props.state,
      profile: {
        ...props.state.profile,
        timezone: props.sessionTimezone
      }
    }),
    [props.state, props.sessionTimezone]
  );
  const selectedBooking = selectedBookingId
    ? props.state.bookings.find((booking) => booking.id === selectedBookingId) ?? null
    : null;
  const sessionDetailProfessional = useMemo(() => {
    if (!selectedBooking) {
      return null;
    }
    return findProfessionalById(selectedBooking.professionalId, props.professionalDirectory);
  }, [selectedBooking, props.professionalDirectory]);
  const browseReviewsProfessional = useMemo(() => {
    if (!browseReviewsProfessionalId) {
      return null;
    }
    return findProfessionalById(browseReviewsProfessionalId, props.professionalDirectory);
  }, [browseReviewsProfessionalId, props.professionalDirectory]);
  const languageChoices: LanguageChoice[] = [
    { value: "es", nativeLabel: "Espanol", englishLabel: "Spanish" },
    { value: "en", nativeLabel: "English", englishLabel: "English" },
    { value: "pt", nativeLabel: "Portugues", englishLabel: "Portuguese" }
  ];

  const {
    handleReserveFromAnywhere,
    handleGoToReservations,
    handleRescheduleBookingFromAnywhere,
    handleGoToProfessional,
    handleChatFromAnywhere
  } = usePortalNavigation({
    navigate,
    onStateChange: props.onStateChange
  });

  const {
    syncActiveProfessionalAssignment,
    addPackage,
    syncPendingDlocalCheckouts,
    purchaseIndividualSessions,
    startTrialCheckout,
    syncTrialPayment,
    syncDlocalPayment,
    refreshSubscriptionFromApi,
    confirmBooking,
    rescheduleBooking,
    cancelBooking,
    planTrialFromDashboard,
    sendMessage,
    markThreadAsRead,
    updatePatientResidency,
    toggleFavoriteProfessional
  } = usePortalActions({
    state: props.state,
    sessionTimezone: props.sessionTimezone,
    professionalDirectory: props.professionalDirectory,
    onStateChange: props.onStateChange,
    onRefreshPortalFromApi: props.onRefreshPortalFromApi
  });

  /**
   * Recuperación silenciosa: si el wallet está en 0 pero hay un checkout
   * REDIRECTED ya PAID en dLocal (return/webhook no llegó), sincroniza una vez.
   * Sin modal de éxito — solo acredita créditos.
   */
  const quietPendingSyncRef = useRef(false);
  useEffect(() => {
    if (quietPendingSyncRef.current) return;
    if (!props.state.authToken) return;
    if ((Number(props.state.subscription.creditsRemaining) || 0) > 0) return;
    quietPendingSyncRef.current = true;
    void syncPendingDlocalCheckouts().catch(() => undefined);
  }, [props.state.authToken, props.state.subscription.creditsRemaining, syncPendingDlocalCheckouts]);

  /**
   * Retorno de dLocal centralizado a nivel portal: procesa el pago sin importar
   * en qué ruta caiga el redirect, evita el "flash" de pantallas viejas y deja
   * al paciente en Home con el foco puesto en lo que compró.
   */
  const {
    checkoutReturnActive,
    loaderVisible: checkoutLoaderVisible,
    successSummary: checkoutSuccessSummary,
    errorMessage: checkoutReturnError,
    dismissSuccess: dismissCheckoutSuccess,
    dismissError: dismissCheckoutError
  } = useDlocalCheckoutReturn({
    language: props.state.language,
    onSyncDlocalPayment: syncDlocalPayment,
    onInvalidatePortalSync: props.onInvalidatePortalSync,
    onRefreshPortalFromApi: async () => {
      await Promise.resolve(props.onRefreshPortalFromApi?.());
      // Tras el batch del portal, re-leer wallet por si el sync en paralelo
      // llegó antes del fulfill y la protección conservó un valor temporal.
      await refreshSubscriptionFromApi({
        minCredits: 1,
        pollAttempts: 4,
        pollDelayMs: 500
      });
    },
    onCheckoutFulfilled: () => {
      const pending = readPendingCheckoutDlocalReturn();
      const creditedSessions =
        typeof pending?.sessionCount === "number" && pending.sessionCount > 0
          ? pending.sessionCount
          : 0;
      if (creditedSessions > 0) {
        armCheckoutCreditProtection();
      }
      const professionalIdToAssign =
        pending?.professionalId?.trim()
        || props.state.assignedProfessionalId?.trim()
        || props.state.selectedProfessionalId?.trim()
        || "";
      props.onStateChange((current) => {
        const next: typeof current = {
          ...current,
          onboardingFinalCompleted: true,
          ...(professionalIdToAssign && !current.assignedProfessionalId?.trim()
            ? {
                therapistSelectionCompleted: true,
                selectedProfessionalId: professionalIdToAssign,
                assignedProfessionalId: professionalIdToAssign,
                activeChatProfessionalId: professionalIdToAssign || current.activeChatProfessionalId
              }
            : professionalIdToAssign
              ? { therapistSelectionCompleted: true }
              : {})
        };
        if (creditedSessions < 1) {
          return next;
        }
        const remaining = Number(current.subscription.creditsRemaining) || 0;
        // Solo fallback optimista si el wallet sigue en 0 (API aún no reflejó / race).
        if (remaining > 0) {
          return next;
        }
        return {
          ...next,
          subscription: {
            ...current.subscription,
            packageName:
              pending?.packageName?.trim()
              || current.subscription.packageName
              || `${creditedSessions} sesiones`,
            creditsTotal: Math.max(Number(current.subscription.creditsTotal) || 0, creditedSessions),
            creditsRemaining: creditedSessions,
            purchasedAt: current.subscription.purchasedAt || new Date().toISOString()
          }
        };
      });
      if (
        professionalIdToAssign
        && !props.state.assignedProfessionalId?.trim()
      ) {
        void syncActiveProfessionalAssignment(professionalIdToAssign);
      }
    }
  });

  const {
    trialReturnActive,
    loaderVisible: trialLoaderVisible,
    errorMessage: trialReturnError,
    dismissError: dismissTrialReturnError
  } = useTrialCheckoutReturn({
    language: props.state.language,
    onSyncTrialPayment: syncTrialPayment,
    confirmTrialBooking: async (professionalId: string, slot: TimeSlot, holdId?: string) => {
      const result = await confirmBooking(professionalId, slot, true, holdId);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      props.onStateChange((current) => ({
        ...current,
        onboardingFinalCompleted: true,
        therapistSelectionCompleted: true
      }));
      return { ok: true };
    },
    onRefreshPortalFromApi: props.onRefreshPortalFromApi
  });

  /** Mientras se confirma un retorno de dLocal (paquete o prueba) no bloqueamos a matching. */
  const lockToTherapistSelection =
    shouldLockToTherapistSelection && !checkoutReturnActive && !trialReturnActive;

  /**
   * Heal post-pago: solo si hay créditos, no hay assign, y selected está set
   * (ya no auto-escribimos matching[0] en selected).
   */
  const healedAssignmentRef = useRef<string | null>(null);
  useEffect(() => {
    const selected = props.state.selectedProfessionalId?.trim() ?? "";
    const assigned = props.state.assignedProfessionalId?.trim() ?? "";
    const hasCredits =
      props.state.subscription.creditsRemaining > 0 || props.state.subscription.creditsTotal > 0;
    if (!selected || assigned || !hasCredits) {
      return;
    }
    if (!props.state.therapistSelectionCompleted) {
      return;
    }
    if (healedAssignmentRef.current === selected) {
      return;
    }
    healedAssignmentRef.current = selected;
    const professionalName =
      props.professionalDirectory.find((item) => item.id === selected)?.fullName ?? null;
    props.onStateChange((current) => {
      if (current.assignedProfessionalId?.trim()) {
        return current;
      }
      return {
        ...current,
        therapistSelectionCompleted: true,
        assignedProfessionalId: selected,
        assignedProfessionalName: professionalName ?? current.assignedProfessionalName,
        activeChatProfessionalId: selected
      };
    });
    void syncActiveProfessionalAssignment(selected);
  }, [
    props.state.selectedProfessionalId,
    props.state.assignedProfessionalId,
    props.state.therapistSelectionCompleted,
    props.state.subscription.creditsRemaining,
    props.state.subscription.creditsTotal,
    props.professionalDirectory,
    props.onStateChange,
    syncActiveProfessionalAssignment
  ]);

  const portalReturnLoaderVisible = checkoutLoaderVisible || trialLoaderVisible;
  const portalReturnError = checkoutReturnError || trialReturnError;
  const dismissPortalReturnError = () => {
    dismissCheckoutError();
    dismissTrialReturnError();
  };

  const onBookingSelectProfessional = useCallback(
    (professionalId: string) => {
      props.onStateChange((current) => ({ ...current, selectedProfessionalId: professionalId }));
    },
    [props.onStateChange]
  );

  useEffect(() => {
    if (!location.pathname.startsWith("/onboarding/final")) {
      return;
    }
    // Con retorno dLocal el lock ya está off: hay que salir de matching a Home
    // (antes `checkoutReturnActive` cortaba acá y el paciente se quedaba en matching).
    if (lockToTherapistSelection && !checkoutReturnActive && !trialReturnActive) {
      return;
    }
    navigate("/", { replace: true });
    const fallbackTimeout = window.setTimeout(() => {
      if (window.location.pathname.startsWith("/onboarding/final")) {
        window.location.replace("/");
      }
    }, 200);
    return () => window.clearTimeout(fallbackTimeout);
  }, [
    location.pathname,
    navigate,
    lockToTherapistSelection,
    trialReturnActive,
    checkoutReturnActive
  ]);

  return (
    <div
      key={`portal-${homeVariant}`}
      className={`portal-shell ${
        packageHireFocus || (hideSidebar && !homeMlChrome)
          ? "onboarding-match-focus"
          : "portal-shell--site-footer"
      }${homeMlChrome && !packageHireFocus ? " portal-shell--home-ml" : ""}`}
    >
      <DiaryPortalToolbarMountProvider>
      <PortalNavigation
        language={props.state.language}
        sessionEmail={props.state.session?.email}
        sessionFullName={props.state.session?.fullName}
        sessionFirstName={props.state.session?.firstName}
        sessionLastName={props.state.session?.lastName}
        unreadMessagesCount={unreadMessagesCount}
        notificationsUnreadCount={notificationsUnreadCount}
        notificationsOpen={ui.notificationsOpen}
        notifications={notificationItems}
        menuOpen={ui.menuOpen}
        languageSummary={languageChoices.find((item) => item.value === props.state.language)?.nativeLabel ?? "Espanol"}
        currencySummary={currencySymbolOnly(props.state.currency)}
        favoriteCount={favoriteCount}
        onToggleMenu={ui.toggleMenu}
        onCloseMenu={ui.closeMenu}
        onToggleNotifications={ui.toggleNotifications}
        onCloseNotifications={ui.closeNotifications}
        onOpenNotification={ui.openNotification}
        onDismissNotification={ui.dismissNotification}
        onMuteNotificationKind={muteNotificationKind}
        onDisableSessionReminders={disableSessionReminders}
        onOpenNotificationSettings={ui.openNotificationSettings}
        onOpenNotificationThread={ui.openNotificationThread}
        onOpenProfileTab={ui.openProfileTabFromMenu}
        onOpenPreferences={ui.openPreferences}
        onLogout={ui.logoutFromMenu}
        hideSidebar={hideSidebar}
        homeMlChrome={homeMlChrome && !packageHireFocus}
        patientHeaderAvatarSrc={patientHeaderAvatarSrc}
        onPatientAvatarError={handleImageFallback}
        authToken={props.state.authToken}
        patientHeaderAvatarUploadBusy={headerAvatarBusy}
        patientHeaderAvatarError={headerAvatarError || null}
        onPatientHeaderAvatarFileChange={handlePatientHeaderAvatarFileChange}
        residencyCountry={props.state.profileResidencyCountry}
        patientMarket={props.state.patientMarket}
      >
        {props.state.intake?.riskBlocked ? (
          <section className="content-card danger">
            <strong>
              {t(props.state.language, {
                es: "Triage de seguridad activo:",
                en: "Safety triage active:",
                pt: "Triagem de seguranca ativa:"
              })}
            </strong>{" "}
            {t(props.state.language, {
              es: "la reserva queda deshabilitada hasta revisión manual.",
              en: "booking is disabled until manual review.",
              pt: "a reserva fica desabilitada ate revisao manual."
            })}
          </section>
        ) : null}

        <main className="portal-main-content">
          <PortalRoutes
            state={props.state}
            stateForDisplay={stateForDisplay}
            fxRates={props.fxRates}
            lockToTherapistSelection={lockToTherapistSelection}
            needsInitialTherapistSelection={needsInitialTherapistSelection}
            sessionTimezone={props.sessionTimezone}
            professionalDirectory={props.professionalDirectory}
            professionalPhotoMap={props.professionalPhotoMap}
            onStateChange={props.onStateChange}
            setSelectedBookingId={openBookingDetail}
            navigate={navigate}
            onImageFallback={handleImageFallback}
            onHeroFallback={handleHeroFallback}
            handleGoToReservations={handleGoToReservations}
            handleRescheduleBookingFromAnywhere={handleRescheduleBookingFromAnywhere}
            handleReserveFromAnywhere={handleReserveFromAnywhere}
            handleGoToProfessional={handleGoToProfessional}
            handleChatFromAnywhere={handleChatFromAnywhere}
            toggleFavoriteProfessional={toggleFavoriteProfessional}
            syncActiveProfessionalAssignment={syncActiveProfessionalAssignment}
            confirmBooking={confirmBooking}
            startTrialCheckout={startTrialCheckout}
            syncTrialPayment={syncTrialPayment}
            rescheduleBooking={rescheduleBooking}
            cancelBooking={cancelBooking}
            planTrialFromDashboard={planTrialFromDashboard}
            addPackage={addPackage}
            updatePatientResidency={updatePatientResidency}
            purchaseIndividualSessions={purchaseIndividualSessions}
            syncDlocalPayment={syncDlocalPayment}
            onRefreshPortalFromApi={props.onRefreshPortalFromApi}
            sendMessage={sendMessage}
            markThreadAsRead={markThreadAsRead}
            onBookingSelectProfessional={onBookingSelectProfessional}
            showPatientGoogleCalendarReconnectCta={props.showPatientGoogleCalendarReconnectCta ?? false}
            onOpenPatientGoogleCalendarConnect={props.onOpenPatientGoogleCalendarConnect}
          />
        </main>
      </PortalNavigation>

      {showSiteFooter ? (
        <PortalFooter
          language={props.state.language}
          residencyCountry={props.state.profileResidencyCountry}
          patientMarket={props.state.patientMarket}
        />
      ) : null}
      </DiaryPortalToolbarMountProvider>
      {selectedBooking && sessionDetailProfessional ? (
        <SessionDetailModal
          booking={selectedBooking}
          timezone={props.sessionTimezone}
          language={props.state.language}
          patientName={
            props.state.session?.fullName?.trim()
            || [props.state.session?.firstName, props.state.session?.lastName].filter(Boolean).join(" ").trim()
            || props.state.session?.email
            || null
          }
          professional={{
            ...sessionDetailProfessional,
            photoUrl: props.professionalPhotoMap[selectedBooking.professionalId]
          }}
          noticeHours={sessionDetailProfessional.cancellationHours}
          startInCancelConfirm={sessionDetailCancelOpen}
          onReschedule={() => {
            const bookingId = selectedBooking.id;
            closeBookingDetail();
            handleRescheduleBookingFromAnywhere(bookingId);
          }}
          onMessageProfessional={() => {
            const professionalId = selectedBooking.professionalId;
            closeBookingDetail();
            handleChatFromAnywhere(professionalId);
          }}
          onCancel={async (reason) => {
            setCancelSubmitting(true);
            const result = await cancelBooking(selectedBooking.id, reason);
            setCancelSubmitting(false);
            if (result.ok) {
              closeBookingDetail();
            }
          }}
          cancelSubmitting={cancelSubmitting}
          onClose={closeBookingDetail}
          onOpenProfessionalReviews={() => setBrowseReviewsProfessionalId(selectedBooking.professionalId)}
          onImageFallback={handleImageFallback}
        />
      ) : null}
      <ProfessionalReviewsModal
        open={browseReviewsProfessional != null}
        language={props.state.language}
        professional={
          browseReviewsProfessional
            ? {
                id: browseReviewsProfessional.id,
                fullName: browseReviewsProfessional.fullName,
                firstName: browseReviewsProfessional.firstName,
                lastName: browseReviewsProfessional.lastName,
                rating: browseReviewsProfessional.rating ?? null,
                reviewsCount: browseReviewsProfessional.reviewsCount ?? 0
              }
            : null
        }
        onClose={() => setBrowseReviewsProfessionalId(null)}
      />
      <ProfessionalReviewModal
        open={reviewModalOpen}
        language={props.state.language}
        authToken={props.state.authToken}
        pending={pendingProfessionalReview}
        onClose={closeReviewModal}
        onSubmitted={() => {
          if (pendingProfessionalReview) {
            portalNotificationStore.dismiss(`professional-review-${pendingProfessionalReview.professionalId}`);
          }
          clearPendingAfterSubmit();
        }}
      />
      <PortalPreferencesModal
        open={ui.preferencesOpen}
        language={props.state.language}
        currency={props.state.currency}
        languageChoices={languageChoices}
        onClose={ui.closePreferences}
        onLanguageChange={(language) => {
          props.onStateChange((current) => ({
            ...current,
            language
          }));
        }}
        onCurrencyChange={(currency) => {
          props.onStateChange((current) => ({
            ...current,
            currency
          }));
        }}
      />
      {portalReturnLoaderVisible ? (
        <div className="checkout-return-loader-overlay" role="presentation">
          <MotivarCarePageLoader language={props.state.language} layout="block" />
        </div>
      ) : null}
      {checkoutSuccessSummary ? (
        <PaymentSuccessModal
          language={props.state.language}
          summary={checkoutSuccessSummary}
          onDismiss={dismissCheckoutSuccess}
        />
      ) : null}
      {portalReturnError ? (
        <div
          className="matching-flow-backdrop payment-modal-backdrop"
          role="presentation"
          onClick={dismissPortalReturnError}
        >
          <section
            className="matching-flow-modal payment-modal"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 className="payment-success-title">
              {t(props.state.language, {
                es: "Necesitamos confirmar tu pago",
                en: "We need to confirm your payment",
                pt: "Precisamos confirmar seu pagamento"
              })}
            </h3>
            <p className="payment-success-detail">{portalReturnError}</p>
            <footer className="matching-flow-footer payment-modal-footer">
              <button
                type="button"
                className="matching-flow-primary payment-modal-primary"
                onClick={dismissPortalReturnError}
              >
                {t(props.state.language, { es: "Entendido", en: "Got it", pt: "Entendi" })}
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </div>
  );
}
