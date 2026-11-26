import { describe, expect, it } from "vitest";
import { buildCalmWeekStrip, mondayYmdOfWeek } from "./buildCalmWeekStrip";

describe("mondayYmdOfWeek", () => {
  it("returns Monday for a Wednesday in Argentina", () => {
    // 2026-11-04 15:00 AR = Wednesday
    const now = new Date("2026-11-04T18:00:00.000Z");
    expect(mondayYmdOfWeek(now, "America/Argentina/Buenos_Aires")).toBe("2026-11-02");
  });
});

describe("buildCalmWeekStrip", () => {
  const professionals = [{ id: "pro-v", fullName: "Lic. Valeria Quiroga", firstName: "Valeria" }];

  it("places a session on the booking day and free slots when enabled", () => {
    const now = new Date("2026-11-04T15:00:00.000Z");
    const { days } = buildCalmWeekStrip({
      now,
      timeZone: "America/Argentina/Buenos_Aires",
      language: "es",
      bookings: [
        {
          id: "b1",
          professionalId: "pro-v",
          startsAt: "2026-11-04T21:00:00.000Z",
          endsAt: "2026-11-04T21:50:00.000Z",
          status: "confirmed"
        }
      ],
      freeSlots: [
        { id: "s1", startsAt: "2026-11-05T16:00:00.000Z" },
        { id: "s2", startsAt: "2026-11-05T21:30:00.000Z" }
      ],
      showFreeSlots: true,
      professionals,
      photoMap: {},
      assignedProfessionalId: "pro-v"
    });

    expect(days).toHaveLength(7);
    const wed = days.find((day) => day.ymd === "2026-11-04");
    expect(wed?.isToday).toBe(true);
    const session = wed?.events.find((event) => event.kind === "session");
    expect(session?.kind === "session" && session.name).toBe("Valeria");
    expect(session?.kind === "session" && session.time).toBe("18:00");
    expect(session?.kind === "session" && session.label).toBe("Valeria 18:00");

    const thu = days.find((day) => day.ymd === "2026-11-05");
    expect(thu?.events.some((event) => event.kind === "free" && event.count === 2)).toBe(true);
  });

  it("hides free slots when showFreeSlots is false", () => {
    const now = new Date("2026-11-04T15:00:00.000Z");
    const { days } = buildCalmWeekStrip({
      now,
      timeZone: "America/Argentina/Buenos_Aires",
      language: "es",
      bookings: [],
      freeSlots: [{ id: "s1", startsAt: "2026-11-05T16:00:00.000Z" }],
      showFreeSlots: false,
      professionals,
      photoMap: {},
      assignedProfessionalId: "pro-v"
    });
    expect(days.every((day) => day.events.every((event) => event.kind !== "free"))).toBe(true);
  });
});
