import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { formatClock, isSameZonedDay } from "./calmHomeFormat";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

function localeTag(language: AppLanguage): string {
  if (language === "en") return "en-US";
  if (language === "pt") return "pt-BR";
  return "es-AR";
}

/** Etiqueta corta del mock: «Hoy, mié 4» / «Jue 5» / en tel solo «Hoy». */
export function formatSlotDayChip(
  startsAt: string,
  timeZone: string,
  language: AppLanguage,
  now: Date,
  opts?: { compact?: boolean }
): string {
  const start = new Date(startsAt);
  const today = isSameZonedDay(start, now, timeZone);
  if (today && opts?.compact) {
    return t(language, { es: "Hoy", en: "Today", pt: "Hoje" });
  }
  const locale = localeTag(language);
  let weekday = "";
  let day = "";
  try {
    weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone })
      .format(start)
      .replace(".", "")
      .slice(0, 3);
    day = new Intl.DateTimeFormat(locale, { day: "numeric", timeZone }).format(start);
  } catch {
    return formatClock(startsAt, timeZone, language);
  }
  if (today) {
    return t(language, {
      es: `Hoy, ${weekday.toLowerCase()} ${day}`,
      en: `Today, ${weekday} ${day}`,
      pt: `Hoje, ${weekday.toLowerCase()} ${day}`
    });
  }
  return `${weekday.charAt(0).toLocaleUpperCase(locale)}${weekday.slice(1)} ${day}`;
}

export function formatSlotTimeChip(startsAt: string, timeZone: string, language: AppLanguage): string {
  return formatClock(startsAt, timeZone, language);
}
