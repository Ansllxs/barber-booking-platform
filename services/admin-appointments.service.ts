import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { computeEndAt, parseTimeToMinutes } from "@/utils/date";
import { isStartAllowedInSegment } from "@/services/availability-slots";
import { BUSINESS } from "@/lib/constants";

const TIMEZONE = BUSINESS.timezone;

function dayBounds(dateYmd: string) {
  return {
    dayStart: fromZonedTime(`${dateYmd}T00:00:00`, TIMEZONE),
    dayEnd: fromZonedTime(`${dateYmd}T23:59:59.999`, TIMEZONE),
  };
}

export function todayYmd(): string {
  return formatInTimeZone(new Date(), TIMEZONE, "yyyy-MM-dd");
}

export async function getAppointmentsForDate(
  dateYmd: string,
  activeBarbersOnly = false,
) {
  const { dayStart, dayEnd } = dayBounds(dateYmd);

  return prisma.appointment.findMany({
    where: {
      barber: activeBarbersOnly ? { isActive: true } : undefined,
      startAt: { gte: dayStart, lte: dayEnd },
      status: { not: "CANCELLED" },
    },
    include: {
      service: {
        select: {
          id: true,
          name: true,
          priceCrc: true,
          durationMinutes: true,
        },
      },
      barber: {
        select: { name: true },
      },
    },
    orderBy: { startAt: "asc" },
  });
}

export async function getAdminDayStats(dateYmd: string) {
  const appointments = await getAppointmentsForDate(dateYmd);
  const confirmed = appointments.filter((a) =>
    ["PENDING", "CONFIRMED"].includes(a.status),
  );
  const completed = appointments.filter((a) => a.status === "COMPLETED");
  const revenue = completed.reduce((sum, a) => sum + a.priceCrc, 0);

  return {
    total: appointments.length,
    upcoming: confirmed.length,
    completed: completed.length,
    revenueCrc: revenue,
    appointments,
  };
}

export async function updateAppointmentStatus(
  id: string,
  status: "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW",
  activeBarbersOnly = false,
) {
  const manual = id.startsWith("walkin-");
  if (manual && status !== "CANCELLED")
    throw new AdminAppointmentError("Usa el editor de servicios manuales.");
  const barber = activeBarbersOnly ? { isActive: true } : undefined;
  return prisma.appointment.update({
    where: manual
      ? { id, barber, source: "ADMIN", status: "COMPLETED" }
      : { id, barber },
    data: {
      status,
      cancellationReason:
        status === "CANCELLED" ? "Cancelada desde el panel" : null,
    },
    include: {
      service: {
        select: { name: true, priceCrc: true, durationMinutes: true },
      },
      barber: { select: { name: true } },
    },
  });
}

export async function updateAppointmentNotes(
  id: string,
  notes: string | null,
  activeBarbersOnly = false,
) {
  const trimmed = notes?.trim() || null;
  return prisma.appointment.update({
    where: { id, barber: activeBarbersOnly ? { isActive: true } : undefined },
    data: { notes: trimmed },
    select: { id: true, notes: true },
  });
}

export class AdminAppointmentError extends Error {}

export async function changeAppointmentService(
  input: {
    id: string;
    serviceId: string;
    expectedServiceId: string;
    expectedPriceCrc: number;
    historicalPriceCrc?: number;
  },
  activeBarbersOnly = false,
) {
  return prisma.$transaction(
    async (tx) => {
      const appointment = await tx.appointment.findUnique({
        where: {
          id: input.id,
          barber: activeBarbersOnly ? { isActive: true } : undefined,
        },
      });
      if (
        !appointment ||
        appointment.id.startsWith("walkin-") ||
        !["PENDING", "CONFIRMED", "COMPLETED"].includes(appointment.status)
      ) {
        throw new AdminAppointmentError(
          "Esta cita no permite cambiar el servicio.",
        );
      }
      const service = await tx.service.findUnique({
        where: { id: input.serviceId },
      });
      if (
        !service ||
        (!service.isActive && service.id !== appointment.serviceId)
      ) {
        throw new AdminAppointmentError("Servicio no disponible.");
      }
      if (
        appointment.serviceId !== input.expectedServiceId ||
        (service.id !== appointment.serviceId &&
          service.priceCrc !== input.expectedPriceCrc)
      ) {
        throw new AdminAppointmentError(
          "La cita o el precio cambió. Actualiza la agenda antes de guardar.",
        );
      }
      if (
        appointment.priceEstimated &&
        input.historicalPriceCrc === undefined &&
        (!activeBarbersOnly || service.id === appointment.serviceId)
      ) {
        throw new AdminAppointmentError(
          "Confirma el precio histórico antes de guardar.",
        );
      }
      if (
        input.historicalPriceCrc !== undefined &&
        !appointment.priceEstimated
      ) {
        throw new AdminAppointmentError(
          "Solo se puede ajustar manualmente un precio histórico estimado.",
        );
      }
      if (service.id === appointment.serviceId && !appointment.priceEstimated) {
        return appointment;
      }

      let endAt = appointment.endAt;
      // Do not rewrite the actual reserved interval of a completed visit.
      if (
        appointment.status !== "COMPLETED" &&
        service.id !== appointment.serviceId
      ) {
        endAt = computeEndAt(appointment.startAt, service.durationMinutes);
        if (endAt > appointment.endAt) {
          const date = formatInTimeZone(
            appointment.startAt,
            TIMEZONE,
            "yyyy-MM-dd",
          );
          const day =
            Number(formatInTimeZone(appointment.startAt, TIMEZONE, "i")) % 7;
          const startMinutes = parseTimeToMinutes(
            formatInTimeZone(appointment.startAt, TIMEZONE, "HH:mm"),
          );
          const [hours, overlap, blocked, blockedDate, settings] =
            await Promise.all([
              tx.businessHours.findMany({
                where: {
                  barberId: appointment.barberId,
                  dayOfWeek: day,
                  isClosed: false,
                },
                orderBy: { openTime: "asc" },
              }),
              tx.appointment.findFirst({
                where: {
                  id: { not: appointment.id },
                  barberId: appointment.barberId,
                  status: { in: ["PENDING", "CONFIRMED", "COMPLETED"] },
                  startAt: { lt: endAt },
                  endAt: { gt: appointment.startAt },
                },
              }),
              tx.blockedHour.findFirst({
                where: {
                  OR: [{ barberId: appointment.barberId }, { barberId: null }],
                  startAt: { lt: endAt },
                  endAt: { gt: appointment.startAt },
                },
              }),
              tx.blockedDate.findFirst({
                where: {
                  OR: [{ barberId: appointment.barberId }, { barberId: null }],
                  date: new Date(date + "T00:00:00Z"),
                },
              }),
              tx.settings.findUnique({ where: { id: "default" } }),
            ]);
          const fits = hours.some((h, i) =>
            isStartAllowedInSegment({
              startMinutes,
              durationMinutes: service.durationMinutes,
              segmentOpen: parseTimeToMinutes(h.openTime),
              segmentClose: parseTimeToMinutes(h.closeTime),
              isLastSegment: i === hours.length - 1,
            }),
          );
          const buffer = settings?.bufferMinutes ?? 0;
          const bufferOverlap =
            buffer > 0 &&
            (await tx.appointment.findFirst({
              where: {
                id: { not: appointment.id },
                barberId: appointment.barberId,
                status: { in: ["PENDING", "CONFIRMED", "COMPLETED"] },
                startAt: { lt: computeEndAt(endAt, buffer) },
                endAt: { gt: computeEndAt(appointment.startAt, -buffer) },
              },
            }));
          if (!fits || overlap || blocked || blockedDate || bufferOverlap) {
            throw new AdminAppointmentError(
              "El nuevo servicio no cabe en el horario sin afectar otras citas.",
            );
          }
        }
      }

      return tx.appointment.update({
        where: { id: appointment.id },
        data: {
          serviceId: service.id,
          endAt,
          priceCrc: input.historicalPriceCrc ?? service.priceCrc,
          priceEstimated: false,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );
}
