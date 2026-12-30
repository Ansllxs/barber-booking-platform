import assert from "node:assert/strict";
import {
  isValidYmd,
  summarizeRevenue,
  weekBounds,
  type RevenueEntry,
} from "../utils/revenue";
import {
  createAdminSession,
  verifyAdminSession,
  SESSION_AGE_SECONDS,
} from "../lib/admin-session";

async function main() {
  assert.equal(isValidYmd("2026-02-30"), false);
  assert.equal(isValidYmd("2028-02-29"), true);
  const week = weekBounds("2026-12-25");
  assert.equal(week.monday, "2026-12-21");
  assert.equal(week.saturday, "2026-12-26");
  assert.equal(week.start.toISOString(), "2026-12-21T06:00:00.000Z");
  assert.equal(week.endExclusive.toISOString(), "2026-12-27T06:00:00.000Z");
  assert.equal(weekBounds("2026-12-27").monday, week.monday);
  assert.equal(weekBounds("2027-01-01").monday, "2026-12-28");
  const entry = (
    at: string,
    priceCrc: number,
    status = "COMPLETED",
    id = "a",
    priceEstimated = false,
  ): RevenueEntry => ({
    startAt: new Date(at),
    priceCrc,
    status,
    barber: { id, name: id },
    priceEstimated,
  });
  const records = [
    entry("2026-12-21T06:00:00Z", 9000),
    entry("2026-12-22T15:00:00Z", 7000, "CONFIRMED"),
    entry("2026-12-22T15:00:00Z", 7000, "PENDING"),
    entry("2026-12-23T15:00:00Z", 7000, "CANCELLED"),
    entry("2026-12-24T15:00:00Z", 7000, "NO_SHOW"),
    entry("2026-12-25T15:00:00Z", 10000, "COMPLETED", "b", true),
    entry("2026-12-27T05:59:59Z", 5001),
    entry("2026-12-27T06:00:00Z", 9999), // Sunday
    entry("2026-12-21T05:59:59Z", 9999), // previous Sunday
  ];
  const result = summarizeRevenue(records, week.days);
  assert.equal(result.count, 3);
  assert.equal(result.revenueCrc, 24001);
  assert.equal(result.estimatedCount, 1);
  assert.equal(result.barberCrc, 10800);
  assert.equal(result.shopCrc + result.barberCrc, result.revenueCrc);
  assert.equal(result.daily[5].revenueCrc, 5001);
  assert.equal(result.byBarber.length, 2);
  assert.equal(summarizeRevenue([], week.days).revenueCrc, 0);
  // A service change replaces the amount on that record, never adds a duplicate.
  records[0].priceCrc = 12000;
  const changed = summarizeRevenue(records, week.days);
  assert.equal(changed.revenueCrc, 27001);
  assert.equal(changed.count, 3);
  records[0].status = "CANCELLED";
  assert.equal(summarizeRevenue(records, week.days).revenueCrc, 15001);
  process.env.ADMIN_SESSION_SECRET =
    "test-secret-with-at-least-thirty-two-characters";
  const now = Date.UTC(2026, 11, 25);
  const token = await createAdminSession(now);
  assert.equal(await verifyAdminSession(token, now), true);
  const barberToken = await createAdminSession(now, "barber");
  assert.equal(await verifyAdminSession(barberToken, now, "barber"), true);
  assert.equal(await verifyAdminSession(barberToken, now), false);
  assert.equal(await verifyAdminSession(token, now, "barber"), false);
  assert.equal(await verifyAdminSession("authenticated", now), false);
  assert.equal(
    await verifyAdminSession(
      token.slice(0, -1) + (token.endsWith("0") ? "1" : "0"),
      now,
    ),
    false,
  );
  assert.equal(
    await verifyAdminSession(token, now + SESSION_AGE_SECONDS * 1000),
    false,
  );
  assert.equal(await verifyAdminSession(undefined, now), false);
  console.log(
    "OK: weekly boundaries, completed-only totals, service changes, commissions, historical estimates and signed sessions.",
  );
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
