import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { isSameZonedDay } from "./calmHomeFormat";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

function ymd(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function dayBefore(key: string): string {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export function calmProWroteLabel(
  createdAt: string,
  now: Date,
  timeZone: string,
  language: AppLanguage
): string {
  const created = new Date(createdAt);
  const today = ymd(now, timeZone);
  const written = ymd(created, timeZone);
  if (written === today || isSameZonedDay(created, now, timeZone)) {
    return t(language, { es: "Te escribió hoy", en: "They wrote today", pt: "Escreveu hoje" });
  }
  if (written === dayBefore(today)) {
    return t(language, { es: "Te escribió ayer", en: "They wrote yesterday", pt: "Escreveu ontem" });
  }
  const locale = language === "en" ? "en-US" : language === "pt" ? "pt-BR" : "es-AR";
  let when = written;
  try {
    when = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone }).format(created);
  } catch {
    when = written;
  }
  return t(language, {
    es: `Te escribió el ${when}`,
    en: `They wrote on ${when}`,
    pt: `Escreveu em ${when}`
  });
}

export function calmProRatingLabel(rating: number, language: AppLanguage): string {
  const locale = language === "en" ? "en-US" : language === "pt" ? "pt-BR" : "es-AR";
  return rating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
