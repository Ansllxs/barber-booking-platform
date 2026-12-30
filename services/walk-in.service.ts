import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { BUSINESS } from "@/lib/constants";
import { computeEndAt } from "@/utils/date";
import { isValidYmd } from "@/utils/revenue";
import { AdminAppointmentError } from "./admin-appointments.service";

export const walkInSchema = z.object({
  id: z.uuid(),
  version: z.iso.datetime().optional(),
  customerName: z.string().trim().min(2).max(80),
  barberId: z.string().min(1),
  serviceId: z.string().min(1),
  date: z.string().refine(isValidYmd),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  expectedPriceCrc: z.number().int().min(0).max(2147483647),
  notes: z.string().trim().max(500),
});

export async function walkInOptions() {
  const barbers = await prisma.barber.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });
  return { barbers };
}

export async function saveWalkIn(
  input: z.infer<typeof walkInSchema>,
  activeBarbersOnly = false,
) {
  const startAt = fromZonedTime(
    input.date + "T" + input.time + ":00",
    BUSINESS.timezone,
  );
  if (
    !Number.isFinite(+startAt) ||
    startAt > new Date() ||
    new Date(input.date + "T00:00:00Z").getUTCDay() === 0
  )
    throw new AdminAppointmentError("Elige una hora pasada de lunes a sábado.");
  const id = "walkin-" + input.id;
  return prisma.$transaction(
    async (tx) => {
      const previous = await tx.appointment.findUnique({
        where: { id },
        include: { barber: { select: { isActive: true } } },
      });
      if (input.version) {
        if (
          !previous ||
          (activeBarbersOnly && !previous.barber.isActive) ||
          previous.source !== "ADMIN" ||
          previous.status !== "COMPLETED" ||
          previous.updatedAt.toISOString() !== input.version ||
          formatInTimeZone(
            previous.startAt,
            BUSINESS.timezone,
            "yyyy-MM-dd",
          ) !== input.date
        )
          throw new AdminAppointmentError(
            "El registro cambió. Actualiza la agenda.",
          );
      } else if (previous)
        throw new AdminAppointmentError("Este registro ya se guardó.");
      const [service, barber] = await Promise.all([
        tx.service.findUnique({ where: { id: input.serviceId } }),
        tx.barber.findUnique({ where: { id: input.barberId } }),
      ]);
      if (
        !service ||
        !barber ||
        (!service.isActive && previous?.serviceId !== service.id) ||
        (!barber.isActive &&
          (activeBarbersOnly || previous?.barberId !== barber.id))
      )
        throw new AdminAppointmentError(
          "El servicio o barbero no está disponible.",
        );
      const sameService = previous?.serviceId === service.id;
      if (!sameService && input.expectedPriceCrc !== service.priceCrc) {
        throw new AdminAppointmentError(
          "El precio cambió. Actualiza la agenda y revisa el servicio.",
        );
      }
      const duration =
        previous?.serviceId === service.id
          ? (+previous.endAt - +previous.startAt) / 60000
          : service.durationMinutes;
      const endAt = computeEndAt(startAt, duration);
      const conflict = await tx.appointment.findFirst({
        where: {
          id: { not: id },
          barberId: barber.id,
          status: { in: ["PENDING", "CONFIRMED", "COMPLETED"] },
          startAt: { lt: endAt },
          endAt: { gt: startAt },
        },
        select: { id: true },
      });
      if (conflict)
        throw new AdminAppointmentError(
          "Ya hay una cita o servicio de este barbero en ese horario. Revisa la agenda.",
        );
      const data = {
        customerName: input.customerName,
        customerPhone: previous?.customerPhone ?? "",
        serviceId: service.id,
        barberId: barber.id,
        startAt,
        endAt,
        priceCrc: sameService ? previous.priceCrc : service.priceCrc,
        notes: input.notes || null,
      };
      return previous
        ? tx.appointment.update({ where: { id }, data })
        : tx.appointment.create({
            data: { ...data, id, source: "ADMIN", status: "COMPLETED" },
          });
    },
    { isolationLevel: "Serializable" },
  );
}
