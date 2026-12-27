import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { BUSINESS } from "@/lib/constants";

export function isValidYmd(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function shiftYmd(ymd: string, days: number): string {
  const date = new Date(ymd + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weekBounds(anchor: string) {
  if (!isValidYmd(anchor)) throw new Error("Fecha inválida");
  const weekDay = new Date(anchor + "T00:00:00Z").getUTCDay();
  const monday = shiftYmd(anchor, -((weekDay + 6) % 7));
  const saturday = shiftYmd(monday, 5);
  return {
    monday,
    saturday,
    start: fromZonedTime(monday + "T00:00:00", BUSINESS.timezone),
    endExclusive: fromZonedTime(
      shiftYmd(monday, 6) + "T00:00:00",
      BUSINESS.timezone,
    ),
    days: Array.from({ length: 6 }, (_, i) => shiftYmd(monday, i)),
  };
}

export type RevenueEntry = {
  startAt: Date;
  status: string;
  priceCrc: number;
  priceEstimated: boolean;
  barber: { id: string; name: string };
};

export function summarizeRevenue(entries: RevenueEntry[], days: string[]) {
  const daily = days.map((date) => ({
    date,
    count: 0,
    revenueCrc: 0,
    estimatedCount: 0,
  }));
  const barbers = new Map<
    string,
    {
      id: string;
      name: string;
      count: number;
      revenueCrc: number;
      barberCrc: number;
      shopCrc: number;
    }
  >();
  let revenueCrc = 0,
    count = 0,
    estimatedCount = 0;
  for (const entry of entries) {
    if (entry.status !== "COMPLETED") continue;
    const date = formatInTimeZone(
      entry.startAt,
      BUSINESS.timezone,
      "yyyy-MM-dd",
    );
    const day = daily.find((d) => d.date === date);
    if (!day) continue;
    revenueCrc += entry.priceCrc;
    count++;
    estimatedCount += Number(entry.priceEstimated);
    day.revenueCrc += entry.priceCrc;
    day.count++;
    day.estimatedCount += Number(entry.priceEstimated);
    const b = barbers.get(entry.barber.id) ?? {
      ...entry.barber,
      count: 0,
      revenueCrc: 0,
      barberCrc: 0,
      shopCrc: 0,
    };
    b.count++;
    b.revenueCrc += entry.priceCrc;
    barbers.set(b.id, b);
  }
  const byBarber = [...barbers.values()]
    .map((b) => {
      const barberCrc = Math.round((b.revenueCrc * 45) / 100);
      return { ...b, barberCrc, shopCrc: b.revenueCrc - barberCrc };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  const barberCrc = byBarber.reduce((sum, b) => sum + b.barberCrc, 0);
  return {
    revenueCrc,
    count,
    estimatedCount,
    barberCrc,
    shopCrc: revenueCrc - barberCrc,
    daily,
    byBarber,
  };
}
