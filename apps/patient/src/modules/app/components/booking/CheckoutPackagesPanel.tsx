import { type ReactNode, type SyntheticEvent } from "react";
import {
  replaceTemplate,
  textByLanguage,
  type AppLanguage,
  type DisplayFxRates,
  type LocalizedText,
  type SupportedCurrency
} from "@therapy/i18n-config";
import {
  formatPackageCardMoney,
  resolvePackageCardDisplayPricing
} from "../../lib/packageCardDisplayPricing";
import { useMobilePortal } from "../../hooks/useMobilePortal";
import { packageBenefitLines } from "../../lib/packageCatalog";
import {
  PackageCatalogError,
  PackageCatalogLoading,
  PackageChooseProfessionalCta
} from "./PackageCatalogSectionExtras";
import type { PackagePlan } from "../../types";
import { PatientResidencyConfirm } from "../PatientResidencyConfirm";
import { CalmPayChoice } from "./HowToPay";
import { PackageHireChoice } from "./PackageHireChoice";
import type { PackageHirePro } from "./PackageHireProSummary";
import { PackageHireShell } from "./PackageHireShell";
import { buildCalmPayOptions } from "./buildCalmPayOptions";
import type { PayChoice } from "./payChoice";
import { calmGivenName } from "../../../home/calm/calmHomeFormat";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

export function CheckoutPackagesPanel(props: {
  language: AppLanguage;
  currency: SupportedCurrency;
  residencyCountry?: string | null;
  fxRates?: DisplayFxRates;
  packagesLoading: boolean;
  packagePlans: PackagePlan[];
  featuredPackageId: string | null;
  /** Precios calculados con tarifa del profesional asignado. */
  pricingReady: boolean;
  /** Precio unitario estimado en la moneda del catálogo (1 crédito o proporcional del primer bundle). */
  unitPriceMajor: number | null;
  onClose: () => void;
  onSelectPlan: (plan: PackagePlan) => void;
  onIndividualPurchase: () => void;
  onRequireProfessional: () => void;
  paymentLoading?: boolean;
  paymentError?: string;
  needsResidencyConfirm?: boolean;
  residencySaving?: boolean;
  onConfirmResidency?: (iso: string) => Promise<void> | void;
  /** Cuando el panel vive dentro de otro modal (Inicio), oculta el chrome duplicado. */
  hideChrome?: boolean;
  /** Paso “elegí cómo pagar”: una sesión o un paquete, con el precio publicado. */
  variant?: "calm";
  /** Lámina 7: shell Volver + radios + resumen pro (sin chrome de Sesiones). */
  presentation?: "hire" | "embedded";
  professionalName?: string | null;
  professionalFirstName?: string | null;
  professionalLastName?: string | null;
  hireProfessional?: PackageHirePro | null;
  preferInitialMeeting?: boolean;
  slotLabel?: string | null;
  onImageFallback?: (event: SyntheticEvent<HTMLImageElement>) => void;
}) {
  const isMobilePortal = useMobilePortal();
  const payBlocked = Boolean(props.needsResidencyConfirm) || Boolean(props.paymentLoading);
  const singleSessionPlan = props.packagePlans.find((plan) => plan.credits === 1) ?? null;
  const bundlePlans = props.packagePlans.filter((plan) => plan.credits > 1);
  const canIndividualCta =
    props.pricingReady && !props.packagesLoading && props.unitPriceMajor !== null && (singleSessionPlan !== null || bundlePlans.length > 0);
  const hasBoundProfessional = Boolean(
    props.professionalFirstName?.trim() || props.professionalName?.trim()
  );
  // Con profesional ya asignado no pedimos “elegí profesional” aunque el catálogo aún cargue.
  const showChooseProfessionalCta = !props.pricingReady && !hasBoundProfessional;

  const individualLinkLabel = t(props.language, {
    es: "Comprar sesiones individuales",
    en: "Buy individual sessions",
    pt: "Comprar sessoes individuais"
  });

  const givenNameForCalm = props.professionalName
    ? calmGivenName({
        fullName: props.professionalName,
        firstName: props.professionalFirstName ?? undefined,
        lastName: props.professionalLastName ?? undefined
      })
    : "";

  if (props.presentation === "hire") {
    const hireShell = (body: ReactNode) => (
      <PackageHireShell
        backLabel={t(props.language, { es: "Volver", en: "Back", pt: "Voltar" })}
        onBack={props.onClose}
      >
        {body}
      </PackageHireShell>
    );

    if (props.packagesLoading || !props.pricingReady) {
      return hireShell(
        <div className="package-hire-cuerpo">
          <div className="package-hire-main">
            <h1 className="package-hire-t1">
              {t(props.language, { es: "Elegí tu ", en: "Choose your ", pt: "Escolha seu " })}
              <em>{t(props.language, { es: "paquete.", en: "package.", pt: "pacote." })}</em>
            </h1>
            <PackageCatalogLoading language={props.language} />
          </div>
        </div>
      );
    }

    if (!props.hireProfessional) {
      return hireShell(
        <div className="package-hire-cuerpo">
          <div className="package-hire-main">
            <h1 className="package-hire-t1">
              {t(props.language, { es: "Elegí tu ", en: "Choose your ", pt: "Escolha seu " })}
              <em>{t(props.language, { es: "paquete.", en: "package.", pt: "pacote." })}</em>
            </h1>
            <PackageChooseProfessionalCta language={props.language} onClick={props.onRequireProfessional} />
          </div>
        </div>
      );
    }
  }

  if (props.variant === "calm" && props.pricingReady && !props.packagesLoading && (bundlePlans.length > 0 || canIndividualCta)) {
    const preferInitialMeeting = props.preferInitialMeeting ?? props.presentation === "hire";
    const options = buildCalmPayOptions({
      language: props.language,
      plans: props.packagePlans,
      featuredId: props.featuredPackageId,
      unitPriceMajor: canIndividualCta ? props.unitPriceMajor : null,
      givenName: givenNameForCalm,
      currency: props.currency,
      fxRates: props.fxRates,
      residencyCountry: props.residencyCountry,
      preferInitialMeeting
    });
    if (options.length > 0) {
      const notice =
        props.needsResidencyConfirm ? (
          <PatientResidencyConfirm
            language={props.language}
            currentIso={props.residencyCountry}
            saving={props.residencySaving}
            onConfirm={(iso) => props.onConfirmResidency?.(iso)}
          />
        ) : props.paymentError ? (
          <p className="error-text" role="alert">{props.paymentError}</p>
        ) : null;
      const onContinue = (choice: PayChoice) => {
        if (payBlocked) return;
        if (choice.kind === "discount") return;
        if (choice.kind === "individual") {
          props.onIndividualPurchase();
          return;
        }
        const plan = props.packagePlans.find((item) => item.id === choice.planId);
        if (plan) props.onSelectPlan(plan);
      };

      if (props.presentation === "hire" && props.hireProfessional) {
        return (
          <PackageHireChoice
            language={props.language}
            options={options}
            professional={props.hireProfessional}
            givenName={givenNameForCalm}
            currencyCode={props.currency}
            blocked={payBlocked}
            notice={notice}
            onContinue={onContinue}
            onBack={props.onClose}
            onImageFallback={props.onImageFallback ?? (() => undefined)}
          />
        );
      }

      return (
        <div className="calm-pay-wrap">
          <CalmPayChoice
            language={props.language}
            options={options}
            slotLabel={props.slotLabel ?? null}
            blocked={payBlocked}
            notice={notice}
            onContinue={onContinue}
            onClose={props.onClose}
          />
        </div>
      );
    }

    if (props.presentation === "hire") {
      return (
        <PackageHireShell
          backLabel={t(props.language, { es: "Volver", en: "Back", pt: "Voltar" })}
          onBack={props.onClose}
        >
          <div className="package-hire-cuerpo">
            <div className="package-hire-main">
              <h1 className="package-hire-t1">
                {t(props.language, { es: "Elegí tu ", en: "Choose your ", pt: "Escolha seu " })}
                <em>{t(props.language, { es: "paquete.", en: "package.", pt: "pacote." })}</em>
              </h1>
              <PackageCatalogError
                language={props.language}
                variant={props.pricingReady ? "published" : "catalog"}
              />
            </div>
          </div>
        </PackageHireShell>
      );
    }
  }

  const individualCta = canIndividualCta ? (
    <button
      type="button"
      className="checkout-packages-individual-bottom-link"
      disabled={!canIndividualCta || props.needsResidencyConfirm}
      onClick={() => props.onIndividualPurchase()}
    >
      {individualLinkLabel}
    </button>
  ) : null;

  return (
    <div className={`checkout-packages-panel-root${isMobilePortal ? " checkout-packages-panel-root--mobile" : ""}${props.hideChrome ? " checkout-packages-panel-root--embedded" : ""}`}>
    {!props.hideChrome ? (
      <div className="session-booking-panel-head checkout-packages-head">
        <div className="checkout-packages-head-inner sessions-package-panel-head-copy">
          <h3>{t(props.language, { es: "Comprar sesiones", en: "Buy sessions", pt: "Comprar sessoes" })}</h3>
          <p>
            {props.pricingReady
              ? t(props.language, {
                  es: "Elegí el paquete que mejor se adapte a tu proceso, o comprá sesiones sueltas al final.",
                  en: "Choose the package that fits your process, or buy individual sessions at the bottom.",
                  pt: "Escolha o pacote que melhor se adapta ao seu processo, ou compre sessoes avulsas no final."
                })
              : t(props.language, {
                  es: "Formatos de 4, 8 y 12 sesiones. Elegí un profesional para ver precios según su tarifa.",
                  en: "4, 8, and 12 session formats. Choose a professional to see prices based on their rate.",
                  pt: "Formatos de 4, 8 e 12 sessoes. Escolha um profissional para ver precos conforme a tarifa."
                })}
          </p>
          {showChooseProfessionalCta ? (
            <PackageChooseProfessionalCta language={props.language} onClick={props.onRequireProfessional} />
          ) : null}
        </div>
        <div className="checkout-packages-head-actions">
          <button type="button" className="checkout-packages-close" onClick={props.onClose}>
            {t(props.language, { es: "Cerrar", en: "Close", pt: "Fechar" })}
          </button>
        </div>
      </div>
    ) : (
      <>
        {showChooseProfessionalCta ? (
          <div className="checkout-packages-embedded-pro-cta">
            <PackageChooseProfessionalCta language={props.language} onClick={props.onRequireProfessional} />
          </div>
        ) : null}
      </>
    )}

      {props.needsResidencyConfirm ? (
        <PatientResidencyConfirm
          language={props.language}
          currentIso={props.residencyCountry}
          saving={props.residencySaving}
          onConfirm={(iso) => props.onConfirmResidency?.(iso)}
        />
      ) : props.paymentError ? (
        <p className="availability-status-message booking-soft-notice checkout-packages-payment-error" role="alert">
          {props.paymentError}
        </p>
      ) : null}

      {props.packagesLoading ? (
        <PackageCatalogLoading language={props.language} />
      ) : props.packagePlans.length === 0 ? (
        <PackageCatalogError
          language={props.language}
          variant={props.pricingReady ? "published" : "catalog"}
        />
      ) : bundlePlans.length === 0 ? (
        singleSessionPlan ? (
          <div className="checkout-individual-only-wrap">
            <p className="checkout-packages-bundles-note">
              {t(props.language, {
                es: "No hay paquetes multi-sesión. Podés comprar solo sesiones sueltas con el botón de abajo.",
                en: "No multi-session bundles. Buy individual sessions with the button below.",
                pt: "Sem pacotes multi-sessao. Compre sessoes avulsas no botao abaixo."
              })}
            </p>
          </div>
        ) : (
          <div className="sessions-empty-state">
            <strong>{t(props.language, { es: "No hay paquetes publicados por ahora.", en: "No packages are published right now.", pt: "Nao ha pacotes publicados no momento." })}</strong>
            <p>
              {t(props.language, {
                es: "Prueba nuevamente en unos minutos o contacta al equipo de soporte.",
                en: "Try again in a few minutes or contact support.",
                pt: "Tente novamente em alguns minutos ou entre em contato com o suporte."
              })}
            </p>
          </div>
        )
      ) : (
        <div className="deal-grid sessions-package-options-grid">
          {bundlePlans.map((plan) => {
            const pricing = props.pricingReady
              ? resolvePackageCardDisplayPricing({
                  priceCents: plan.priceCents,
                  discountPercent: plan.discountPercent,
                  credits: plan.credits,
                  displayCurrency: props.currency,
                  fxRates: props.fxRates
                })
              : null;
            const money = (amountMajor: number) =>
              formatPackageCardMoney({
                amountMajor,
                displayCurrency: props.currency,
                language: props.language,
                residencyCountry: props.residencyCountry
              });
            const benefitLines = packageBenefitLines(plan.credits, (values) => t(props.language, values));

            return (
              <div className="checkout-package-column" key={plan.id}>
                <div className={`deal-card-shell ${props.featuredPackageId === plan.id ? "featured" : ""}`}>
                  <div className="deal-card-roof" aria-hidden={props.featuredPackageId !== plan.id}>
                    {props.featuredPackageId === plan.id ? (
                      <span className="deal-card-featured-kicker">{t(props.language, { es: "Más elegido", en: "Best seller", pt: "Mais escolhido" })}</span>
                    ) : null}
                  </div>
                  <article
                    className="deal-card dashboard-deal-card sessions-package-card"
                  >
                    <div className="sessions-package-card-topline">
                      <span className="sessions-package-card-saving">
                        {pricing
                          ? replaceTemplate(
                              t(props.language, {
                                es: "Ahorras {amount}",
                                en: "You save {amount}",
                                pt: "Voce economiza {amount}"
                              }),
                              { amount: money(pricing.savingLocalMajor) }
                            )
                          : t(props.language, {
                              es: "Precio según profesional",
                              en: "Price based on professional",
                              pt: "Preco conforme profissional"
                            })}
                      </span>
                    </div>
                    <h3>{plan.name}</h3>
                    <p className="sessions-package-card-description">{plan.description}</p>
                    <div className="deal-pricing-top">
                      {pricing ? (
                        <>
                          <span className="deal-list-price">{money(pricing.listLocalMajor)}</span>
                          <span className="deal-discount-badge">{pricing.discountPercent}% OFF</span>
                        </>
                      ) : (
                        <span className="deal-price-pending-label">
                          {t(props.language, {
                            es: "Precio al elegir profesional",
                            en: "Price shown after choosing a professional",
                            pt: "Preco ao escolher profissional"
                          })}
                        </span>
                      )}
                    </div>
                    <p className={`deal-main-price${pricing ? "" : " deal-main-price--placeholder"}`}>
                      {pricing ? (
                        <>
                          {money(pricing.perSessionLocalMajor)}
                          <span className="deal-main-price-unit">
                            {t(props.language, { es: "/sesión", en: "/session", pt: "/sessao" })}
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </p>
                    <p className="sessions-package-card-unit">
                      {pricing
                        ? replaceTemplate(
                            t(props.language, {
                              es: "Total del paquete {amount}",
                              en: "Package total {amount}",
                              pt: "Total do pacote {amount}"
                            }),
                            { amount: money(pricing.totalLocalMajor) }
                          )
                        : t(props.language, {
                            es: "Tarifa del profesional × sesiones − descuento del paquete",
                            en: "Professional rate × sessions − package discount",
                            pt: "Tarifa do profissional × sessoes − desconto do pacote"
                          })}
                    </p>
                    <ul className="sessions-package-benefits">
                      {benefitLines.map((benefit) => (
                        <li key={benefit}>{benefit}</li>
                      ))}
                    </ul>
                    {!isMobilePortal ? (
                      <p className="deal-caption-strong">
                        {replaceTemplate(
                          t(props.language, {
                            es: "Incluye {count} sesiones.",
                            en: "Includes {count} sessions.",
                            pt: "Inclui {count} sessoes."
                          }),
                          { count: String(plan.credits) }
                        )}
                      </p>
                    ) : null}
                    <div className="sessions-package-card-footer">
                      <button
                        className="deal-select-button"
                        type="button"
                        disabled={payBlocked}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (payBlocked) {
                            return;
                          }
                          if (!props.pricingReady) {
                            props.onRequireProfessional();
                            return;
                          }
                          props.onSelectPlan(plan);
                        }}
                      >
                        {props.pricingReady
                          ? t(props.language, { es: "Adquirir este paquete", en: "Get this package", pt: "Adquirir este pacote" })
                          : t(props.language, {
                              es: "Elegir profesional",
                              en: "Choose professional",
                              pt: "Escolher profissional"
                            })}
                      </button>
                    </div>
                  </article>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {individualCta ? <div className="checkout-packages-individual-bottom">{individualCta}</div> : null}
    </div>
  );
}
