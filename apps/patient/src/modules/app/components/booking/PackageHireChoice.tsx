import { type ReactNode, type SyntheticEvent, useState } from "react";
import { replaceTemplate, textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";
import { useMobilePortal } from "../../hooks/useMobilePortal";
import { PackageHireBondNote } from "./PackageHireBondNote";
import { PackageHireDiscountOption } from "./PackageHireDiscountOption";
import { PackageHireMobileBar } from "./PackageHireMobileBar";
import { PackageHireOptionCard } from "./PackageHireOptionCard";
import { PackageHireProSummary, type PackageHirePro } from "./PackageHireProSummary";
import { PackageHireShell } from "./PackageHireShell";
import type { CalmPayOption } from "./buildCalmPayOptions";
import { samePayChoice, type PayChoice } from "./payChoice";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Compositor lámina 7: Elegí tu paquete. */
export function PackageHireChoice(props: {
  language: AppLanguage;
  options: CalmPayOption[];
  professional: PackageHirePro;
  givenName: string;
  currencyCode: string;
  blocked: boolean;
  notice?: ReactNode;
  onContinue: (choice: PayChoice) => void;
  onBack: () => void;
  onImageFallback: (event: SyntheticEvent<HTMLImageElement>) => void;
}) {
  const isMobile = useMobilePortal();
  const [choice, setChoice] = useState<PayChoice | null>(
    () => props.options.find((option) => option.preferred)?.choice ?? props.options[0]?.choice ?? null
  );
  const selected =
    choice?.kind === "discount"
      ? null
      : props.options.find((option) => samePayChoice(option.choice, choice)) ?? props.options[0] ?? null;
  const discountSelected = choice?.kind === "discount";
  const continueBlocked = props.blocked || discountSelected || !selected;

  const lead = props.givenName
    ? replaceTemplate(
        t(props.language, {
          es: "Sesiones con {name}. Sin suscripción ni renovación automática.",
          en: "Sessions with {name}. No subscription or auto-renewal.",
          pt: "Sessões com {name}. Sem assinatura nem renovação automática."
        }),
        { name: props.givenName }
      )
    : t(props.language, {
        es: "Sin suscripción ni renovación automática.",
        en: "No subscription or auto-renewal.",
        pt: "Sem assinatura nem renovação automática."
      });

  const onPay = () => {
    if (continueBlocked || !selected) return;
    props.onContinue(selected.choice);
  };

  return (
    <PackageHireShell
      backLabel={t(props.language, { es: "Volver", en: "Back", pt: "Voltar" })}
      onBack={props.onBack}
    >
      <div className={`package-hire-cuerpo${isMobile ? " package-hire-cuerpo--tel" : ""}`}>
        <div className="package-hire-main">
          <h1 className="package-hire-t1">
            {t(props.language, { es: "Elegí tu ", en: "Choose your ", pt: "Escolha seu " })}
            <em>{t(props.language, { es: "paquete.", en: "package.", pt: "pacote." })}</em>
          </h1>
          {!isMobile ? <p className="package-hire-bajada">{lead}</p> : null}
          {isMobile ? (
            <PackageHireProSummary
              language={props.language}
              professional={props.professional}
              selected={selected}
              currencyCode={props.currencyCode}
              blocked={continueBlocked}
              compact
              onImageFallback={props.onImageFallback}
            />
          ) : null}
          {props.notice}
          <div
            className="package-hire-opciones"
            role="radiogroup"
            aria-label={t(props.language, { es: "Elegí tu paquete", en: "Choose your package", pt: "Escolha seu pacote" })}
          >
            {props.options.map((option) => (
              <PackageHireOptionCard
                key={option.key}
                option={option}
                selected={samePayChoice(option.choice, selected?.choice ?? null)}
                compact={isMobile}
                onSelect={() => setChoice(option.choice)}
              />
            ))}
            <PackageHireDiscountOption
              language={props.language}
              selected={discountSelected}
              compact={isMobile}
              onSelect={() => setChoice({ kind: "discount" })}
            />
          </div>
          {discountSelected ? (
            <p className="package-hire-discount-stub" role="status">
              {t(props.language, {
                es: "Los códigos de descuento se habilitan pronto. Mientras tanto, elegí un paquete o el encuentro inicial.",
                en: "Discount codes are coming soon. Meanwhile, choose a package or the initial meeting.",
                pt: "Os códigos de desconto chegam em breve. Enquanto isso, escolha um pacote ou o encontro inicial."
              })}
            </p>
          ) : null}
          <PackageHireBondNote language={props.language} givenName={props.givenName} compact={isMobile} />
        </div>
        {!isMobile ? (
          <PackageHireProSummary
            language={props.language}
            professional={props.professional}
            selected={selected}
            currencyCode={props.currencyCode}
            blocked={continueBlocked}
            showPayActions
            onContinue={onPay}
            onImageFallback={props.onImageFallback}
          />
        ) : null}
      </div>
      {isMobile && selected && !discountSelected ? (
        <PackageHireMobileBar
          language={props.language}
          selected={selected}
          currencyCode={props.currencyCode}
          blocked={continueBlocked}
          onContinue={onPay}
        />
      ) : null}
    </PackageHireShell>
  );
}
