import {
  type AppLanguage,
  type SupportedCurrency
} from "@therapy/i18n-config";

function localeTag(language: AppLanguage, residencyCountry?: string | null): string {
  const iso = residencyCountry?.trim().toUpperCase();
  if (iso === "BR" || language === "pt") return "pt-BR";
  if (iso === "US" || language === "en") return "en-US";
  if (iso === "MX") return "es-MX";
  if (iso === "CO") return "es-CO";
  if (iso === "CL") return "es-CL";
  return "es-AR";
}

/** Monto hire: símbolo + número, sin código de moneda (va en la meta). */
export function formatPackageHireAmount(params: {
  amountMajor: number;
  displayCurrency: SupportedCurrency;
  language: AppLanguage;
  residencyCountry?: string | null;
}): string {
  return new Intl.NumberFormat(localeTag(params.language, params.residencyCountry), {
    style: "currency",
    currency: params.displayCurrency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0
  }).format(params.amountMajor);
}
