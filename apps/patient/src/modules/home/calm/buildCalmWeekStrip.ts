import { type AppLanguage, textByLanguage, type LocalizedText } from "@therapy/i18n-config";
import { formatClock, formatClockEq } from "./calmHomeFormat";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

export type CalmWeekStripBooking = {
  id: string;
  professionalId: string;
  startsAt: string;
  endsAt: string;
  status: "confirmed" | "cancelled";
};

export type CalmWeekStripSlot = {
  id: string;
  startsAt: string;
};

export type CalmWeekStripEvent =
  | {
      kind: "session";
      bookingId: string;
      /** Nombre de pila (línea 1 del mock). */
      name: string;
      /** Hora 24h (línea 2 del mock, p. ej. `18:00`). */
      time: string;
      /** Accesible / legacy: `Valeria 18:00`. */
      label: string;
      done: boolean;
      photoUrl: string | null;
    }
  | {
      kind: "free";
      label: string;
      count: number;
    };

export type CalmWeekStripDay = {
  ymd: string;
  dayNumber: number;
  weekdayShort: string;
  isToday: boolean;
  events: CalmWeekStripEvent[];
};

function zonedYmd(date: Date, timeZone: string): string {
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

function addYmdDays(ymd: string, days: number): string {
  const [year, month, day] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Lunes de la semana que contiene `now` (zona del paciente). */
export function mondayYmdOfWeek(now: Date, timeZone: string): string {
  const key = zonedYmd(now, timeZone);
  let weekday = "Mon";
  try {
    weekday = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(now);
  } catch {
    weekday = "Mon";
  }
  const map: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6
  };
  const offset = map[weekday.slice(0, 3)] ?? 0;
  return addYmdDays(key, -offset);
}

function weekdayShortLabel(ymd: string, timeZone: string, language: AppLanguage, isToday: boolean): string {
  if (isToday) {
    return t(language, { es: "Hoy", en: "Today", pt: "Hoje" });
  }
  const locale = language === "en" ? "en-US" : language === "pt" ? "pt-BR" : "es-AR";
  const [year, month, day] = ymd.split("-").map(Number);
  const noon = new Date(Date.UTC(year, month - 1, day, 15));
  try {
    const raw = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone }).format(noon);
    return raw.replace(".", "").slice(0, 3);
  } catch {
    return ymd;
  }
}

function givenName(fullName: string, firstName?: string): string {
  if (firstName?.trim()) return firstName.trim().split(/\s+/)[0] ?? firstName.trim();
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const honorific = /^(dr|dra|lic|licda|psic|mr|mrs|ms|sr|sra)\.?$/i;
  const filtered = parts.filter((part) => !honorific.test(part));
  return filtered[0] ?? parts[0] ?? fullName;
}

export function buildCalmWeekStrip(input: {
  now: Date;
  timeZone: string;
  language: AppLanguage;
  bookings: CalmWeekStripBooking[];
  freeSlots: CalmWeekStripSlot[];
  showFreeSlots: boolean;
  professionals: Array<{ id: string; fullName: string; firstName?: string }>;
  photoMap: Record<string, string>;
  /** Si hay vínculo, solo sesiones/slots de ese pro (hoy: un lazo). */
  assignedProfessionalId?: string | null;
}): { days: CalmWeekStripDay[]; rangeLabel: string; monthLabel: string } {
  const monday = mondayYmdOfWeek(input.now, input.timeZone);
  const todayKey = zonedYmd(input.now, input.timeZone);
  const proById = new Map(input.professionals.map((pro) => [pro.id, pro]));
  const assigned = input.assignedProfessionalId ?? null;

  const weekBookings = input.bookings.filter((booking) => {
    if (booking.status === "cancelled") return false;
    if (assigned && booking.professionalId !== assigned) return false;
    const key = zonedYmd(new Date(booking.startsAt), input.timeZone);
    return key >= monday && key <= addYmdDays(monday, 6);
  });

  const weekSlots = input.showFreeSlots
    ? input.freeSlots.filter((slot) => {
        const start = new Date(slot.startsAt).getTime();
        if (!Number.isFinite(start) || start <= input.now.getTime()) return false;
        const key = zonedYmd(new Date(slot.startsAt), input.timeZone);
        return key >= monday && key <= addYmdDays(monday, 6);
      })
    : [];

  const days: CalmWeekStripDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const ymd = addYmdDays(monday, i);
    const isToday = ymd === todayKey;
    const dayBookings = weekBookings
      .filter((booking) => zonedYmd(new Date(booking.startsAt), input.timeZone) === ymd)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const daySlots = weekSlots
      .filter((slot) => zonedYmd(new Date(slot.startsAt), input.timeZone) === ymd)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

    const events: CalmWeekStripEvent[] = [];
    for (const booking of dayBookings) {
      const pro = proById.get(booking.professionalId);
      const name = pro ? givenName(pro.fullName, pro.firstName) : "";
      const clock = formatClockEq(booking.startsAt, input.timeZone);
      const done = new Date(booking.endsAt).getTime() < input.now.getTime();
      const label = done ? `${name} ${clock} ✓` : `${name} ${clock}`;
      events.push({
        kind: "session",
        bookingId: booking.id,
        name,
        time: done ? `${clock} ✓` : clock,
        label,
        done,
        photoUrl: input.photoMap[booking.professionalId] ?? null
      });
    }

    if (daySlots.length === 1) {
      const clock = formatClock(daySlots[0]!.startsAt, input.timeZone, input.language);
      events.push({
        kind: "free",
        label: t(input.language, {
          es: `Libre ${clock}`,
          en: `Open ${clock}`,
          pt: `Livre ${clock}`
        }),
        count: 1
      });
    } else if (daySlots.length > 1) {
      events.push({
        kind: "free",
        label: t(input.language, {
          es: `${daySlots.length} libres`,
          en: `${daySlots.length} open`,
          pt: `${daySlots.length} livres`
        }),
        count: daySlots.length
      });
    }

    days.push({
      ymd,
      dayNumber: Number(ymd.slice(8, 10)),
      weekdayShort: weekdayShortLabel(ymd, input.timeZone, input.language, isToday),
      isToday,
      events
    });
  }

  const sunday = addYmdDays(monday, 6);
  const locale = input.language === "en" ? "en-US" : input.language === "pt" ? "pt-BR" : "es-AR";
  const startDay = Number(monday.slice(8, 10));
  const endDay = Number(sunday.slice(8, 10));
  let monthName = "";
  try {
    const [y, m, d] = monday.split("-").map(Number);
    monthName = new Intl.DateTimeFormat(locale, {
      month: "long",
      timeZone: input.timeZone
    }).format(new Date(Date.UTC(y, m - 1, d, 15)));
  } catch {
    monthName = monday.slice(5, 7);
  }
  const monthTitle = monthName.charAt(0).toLocaleUpperCase(locale) + monthName.slice(1);

  const rangeLabel = t(input.language, {
    es: `${startDay} al ${endDay} de ${monthName}`,
    en: `${startDay}–${endDay} ${monthName}`,
    pt: `${startDay} a ${endDay} de ${monthName}`
  });

  const monthLabel = t(input.language, {
    es: `${monthTitle} ${monday.slice(0, 4)}`,
    en: `${monthTitle} ${monday.slice(0, 4)}`,
    pt: `${monthTitle} ${monday.slice(0, 4)}`
  });

  return { days, rangeLabel, monthLabel };
}
