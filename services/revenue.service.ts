import { prisma } from "@/lib/prisma";
import { summarizeRevenue, weekBounds } from "@/utils/revenue";

export async function getWeeklyRevenue(anchor: string) {
  const week = weekBounds(anchor);
  const appointments = await prisma.appointment.findMany({
    where: {
      status: "COMPLETED",
      startAt: { gte: week.start, lt: week.endExclusive },
    },
    select: {
      startAt: true,
      status: true,
      priceCrc: true,
      priceEstimated: true,
      barber: { select: { id: true, name: true } },
    },
  });
  return { ...week, ...summarizeRevenue(appointments, week.days) };
}
