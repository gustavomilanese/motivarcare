import type { AppLanguage } from "@therapy/i18n-config";
import type { TimeSlot } from "../../../app/types";

function localeTag(language: AppLanguage): string {
  if (language === "en") return "en-US";
  if (language === "pt") return "pt-BR";
  return "es-AR";
}

export function dayKey(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function daySectionLabel(
  iso: string,
  timeZone: string,
  language: AppLanguage,
  now: Date
): string {
  const locale = localeTag(language);
  try {
    const start = new Date(iso);
    const todayKey = dayKey(now.toISOString(), timeZone);
    const slotKey = dayKey(iso, timeZone);
    const base = new Intl.DateTimeFormat(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone
    }).format(start);
    const capitalized = base.charAt(0).toLocaleUpperCase(locale) + base.slice(1);
    if (todayKey === slotKey) {
      if (language === "en") return `Today, ${capitalized}`;
      if (language === "pt") return `Hoje, ${capitalized}`;
      return `Hoy, ${capitalized}`;
    }
    return capitalized;
  } catch {
    return iso.slice(0, 10);
  }
}

export type DaySlotGroup = {
  key: string;
  label: string;
  slots: TimeSlot[];
};

export function groupSlotsByDay(params: {
  slots: TimeSlot[];
  timeZone: string;
  language: AppLanguage;
  now?: Date;
}): DaySlotGroup[] {
  const now = params.now ?? new Date();
  const groups = new Map<string, TimeSlot[]>();
  const ordered = [...params.slots].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  for (const slot of ordered) {
    const key = dayKey(slot.startsAt, params.timeZone);
    const list = groups.get(key) ?? [];
    list.push(slot);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, slots]) => ({
    key,
    label: daySectionLabel(slots[0]?.startsAt ?? key, params.timeZone, params.language, now),
    slots
  }));
}
