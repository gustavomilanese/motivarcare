import {
  convertUsdMajorToDisplayMajor,
  replaceTemplate,
  textByLanguage,
  type AppLanguage,
  type DisplayFxRates,
  type LocalizedText,
  type SupportedCurrency
} from "@therapy/i18n-config";
import { formatPackageCardMoney, resolvePackageCardDisplayPricing } from "../../lib/packageCardDisplayPricing";
import { formatPackageHireAmount } from "./lib/packageHireMoney";
import { defaultPayChoice, samePayChoice, type PayChoice } from "./payChoice";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

export type CalmPayOption = {
  key: string;
  choice: PayChoice;
  credits: number;
  title: string;
  detail: string;
  price: string;
  /** Monto hire (símbolo + número) para el layout Ronda 2. */
  priceAmount: string;
  /** Meta bajo el monto: "ARS" o "ARS · 4 sesiones". */
  priceMeta: string;
  note: string;
  saving: string | null;
  chip: string | null;
  chipTone: "amarillo" | "lima" | null;
  summaryLabel: string;
  total: string;
  totalAmount: string;
  list: string | null;
  preferred: boolean;
};

type Plan = {
  id: string;
  credits: number;
  priceCents: number;
  discountPercent: number;
};

export function buildCalmPayOptions(input: {
  language: AppLanguage;
  plans: Plan[];
  featuredId: string | null;
  unitPriceMajor: number | null;
  givenName: string;
  currency: SupportedCurrency;
  fxRates?: DisplayFxRates;
  residencyCountry?: string | null;
  /** Lámina 7: encuentro inicial por defecto + copy hire. */
  preferInitialMeeting?: boolean;
}): CalmPayOption[] {
  const hire = Boolean(input.preferInitialMeeting);
  const money = (amountMajor: number) =>
    formatPackageCardMoney({
      amountMajor,
      displayCurrency: input.currency,
      language: input.language,
      residencyCountry: input.residencyCountry
    });
  const amountOnly = (amountMajor: number) =>
    formatPackageHireAmount({
      amountMajor,
      displayCurrency: input.currency,
      language: input.language,
      residencyCountry: input.residencyCountry
    });

  const withName = (count: number) =>
    input.givenName
      ? replaceTemplate(
          count === 1
            ? t(input.language, {
                es: "1 sesión con {name}",
                en: "1 session with {name}",
                pt: "1 sessão com {name}"
              })
            : t(input.language, {
                es: "{count} sesiones con {name}",
                en: "{count} sessions with {name}",
                pt: "{count} sessões com {name}"
              }),
          { count: String(count), name: input.givenName }
        )
      : count === 1
        ? t(input.language, { es: "1 sesión", en: "1 session", pt: "1 sessão" })
        : replaceTemplate(
            t(input.language, {
              es: "{count} sesiones",
              en: "{count} sessions",
              pt: "{count} sessões"
            }),
            { count: String(count) }
          );

  const bundles = input.plans.filter((plan) => plan.credits > 1);
  const options: CalmPayOption[] = [];
  const allowIndividual =
    input.unitPriceMajor !== null &&
    input.unitPriceMajor > 0 &&
    (bundles.length > 0 || input.plans.some((plan) => plan.credits === 1));
  const preferred = defaultPayChoice(input.plans, input.featuredId, allowIndividual, {
    preferInitialMeeting: hire
  });
  const mark = (choice: PayChoice) => samePayChoice(choice, preferred);

  if (allowIndividual && input.unitPriceMajor !== null) {
    const individualLocalMajor = convertUsdMajorToDisplayMajor(
      input.unitPriceMajor,
      input.currency,
      input.fxRates
    );
    const price = money(individualLocalMajor);
    const priceAmount = amountOnly(individualLocalMajor);
    const title = hire
      ? t(input.language, {
          es: "Encuentro inicial · 1 sesión",
          en: "Initial meeting · 1 session",
          pt: "Encontro inicial · 1 sessão"
        })
      : withName(1);
    const detail = hire
      ? input.givenName
        ? replaceTemplate(
            t(input.language, {
              es: "Una primera sesión para conocerse. Si seguís con {name}, después podés sumar un paquete.",
              en: "A first session to get to know each other. If you continue with {name}, you can add a package later.",
              pt: "Uma primeira sessão para se conhecerem. Se seguir com {name}, depois pode somar um pacote."
            }),
            { name: input.givenName }
          )
        : t(input.language, {
            es: "Una primera sesión para conocerse. Después podés sumar un paquete.",
            en: "A first session to get to know each other. You can add a package later.",
            pt: "Uma primeira sessão para se conhecerem. Depois pode somar um pacote."
          })
      : t(input.language, { es: "Solo esta sesión.", en: "Just this session.", pt: "Só esta sessão." });
    const summaryLabel = hire
      ? input.givenName
        ? replaceTemplate(
            t(input.language, {
              es: "Encuentro inicial con {name}",
              en: "Initial meeting with {name}",
              pt: "Encontro inicial com {name}"
            }),
            { name: input.givenName }
          )
        : t(input.language, {
            es: "Encuentro inicial",
            en: "Initial meeting",
            pt: "Encontro inicial"
          })
      : withName(1);

    options.push({
      key: "individual",
      choice: { kind: "individual" },
      credits: 1,
      title,
      detail,
      price,
      priceAmount,
      priceMeta: input.currency,
      note: t(input.language, { es: "1 sesión", en: "1 session", pt: "1 sessão" }),
      saving: null,
      chip: hire
        ? t(input.language, {
            es: "Recomendado para empezar",
            en: "Recommended to start",
            pt: "Recomendado para começar"
          })
        : null,
      chipTone: hire ? "amarillo" : null,
      summaryLabel,
      total: price,
      totalAmount: priceAmount,
      list: null,
      preferred: mark({ kind: "individual" })
    });
  }

  for (const plan of bundles) {
    const pricing = resolvePackageCardDisplayPricing({
      priceCents: plan.priceCents,
      discountPercent: plan.discountPercent,
      credits: plan.credits,
      displayCurrency: input.currency,
      fxRates: input.fxRates
    });
    const total = money(pricing.totalLocalMajor);
    const totalAmount = amountOnly(pricing.totalLocalMajor);
    const perSession = money(pricing.perSessionLocalMajor);
    const perSessionAmount = amountOnly(pricing.perSessionLocalMajor);
    const savingLabel =
      pricing.savingLocalMajor > 0
        ? replaceTemplate(
            t(input.language, { es: "Ahorrás {amount}", en: "You save {amount}", pt: "Você economiza {amount}" }),
            { amount: money(pricing.savingLocalMajor) }
          )
        : null;
    const title = hire
      ? replaceTemplate(
          t(input.language, {
            es: "Paquete de {count} sesiones",
            en: "Package of {count} sessions",
            pt: "Pacote de {count} sessões"
          }),
          { count: String(plan.credits) }
        )
      : withName(plan.credits);
    const detail = hire
      ? input.givenName
        ? replaceTemplate(
            t(input.language, {
              es: "{price} por sesión. Las sesiones son solo con {name}.",
              en: "{price} per session. Sessions are only with {name}.",
              pt: "{price} por sessão. As sessões são só com {name}."
            }),
            { price: perSessionAmount, name: input.givenName }
          )
        : replaceTemplate(
            t(input.language, {
              es: "{price} por sesión.",
              en: "{price} per session.",
              pt: "{price} por sessão."
            }),
            { price: perSessionAmount }
          )
      : replaceTemplate(
          t(input.language, {
            es: "{price} por sesión.",
            en: "{price} per session.",
            pt: "{price} por sessão."
          }),
          { price: perSession }
        );

    options.push({
      key: plan.id,
      choice: { kind: "plan", planId: plan.id },
      credits: plan.credits,
      title,
      detail,
      price: total,
      priceAmount: totalAmount,
      priceMeta: hire
        ? replaceTemplate(
            t(input.language, {
              es: "{currency} · {count} sesiones",
              en: "{currency} · {count} sessions",
              pt: "{currency} · {count} sessões"
            }),
            { currency: input.currency, count: String(plan.credits) }
          )
        : replaceTemplate(
            t(input.language, {
              es: "{count} sesiones",
              en: "{count} sessions",
              pt: "{count} sessões"
            }),
            { count: String(plan.credits) }
          ),
      note: replaceTemplate(
        t(input.language, {
          es: "{count} sesiones",
          en: "{count} sessions",
          pt: "{count} sessões"
        }),
        { count: String(plan.credits) }
      ),
      saving: savingLabel,
      chip: savingLabel,
      chipTone: savingLabel ? "lima" : null,
      summaryLabel: withName(plan.credits),
      total,
      totalAmount,
      list: pricing.savingLocalMajor > 0 ? money(pricing.listLocalMajor) : null,
      preferred: mark({ kind: "plan", planId: plan.id })
    });
  }

  return options;
}
