import { redirect } from "next/navigation";
import { AdminDayBoard } from "@/features/admin/components/admin-day-board";
import { getBarberAccess } from "@/lib/barber-access";
import {
  getAppointmentsForDate,
  todayYmd,
} from "@/services/admin-appointments.service";
import { listActiveServices } from "@/services/appointment.service";
import { walkInOptions } from "@/services/walk-in.service";
import { isValidYmd } from "@/utils/revenue";

export const metadata = {
  title: "Agenda de barbería — COELI",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function BarberAgenda({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  if (!(await getBarberAccess())) redirect("/barberos/login");

  const query = (await searchParams).date;
  const date =
    typeof query === "string" && isValidYmd(query) ? query : todayYmd();
  const [appointments, catalog, options] = await Promise.all([
    getAppointmentsForDate(date, true),
    listActiveServices(),
    walkInOptions(),
  ]);

  return (
    <main className="bg-luxury min-h-dvh">
      <AdminDayBoard
        role="barber"
        date={date}
        options={options}
        services={catalog.map(({ id, name, priceCrc, durationMinutes }) => ({
          id,
          name,
          priceCrc,
          durationMinutes,
        }))}
        total={appointments.length}
        upcoming={
          appointments.filter(
            (a) => a.status === "PENDING" || a.status === "CONFIRMED",
          ).length
        }
        completed={appointments.filter((a) => a.status === "COMPLETED").length}
        appointments={appointments.map((a) => ({
          id: a.id,
          version: a.updatedAt.toISOString(),
          barberId: a.barberId,
          customerName: a.customerName,
          customerPhone: a.customerPhone,
          startAt: a.startAt.toISOString(),
          endAt: a.endAt.toISOString(),
          status: a.status,
          notes: a.notes,
          service: {
            id: a.service.id,
            name: a.service.name,
            priceCrc: a.service.priceCrc,
            durationMinutes: Math.round((+a.endAt - +a.startAt) / 60000),
          },
          barber: a.barber,
        }))}
      />
    </main>
  );
}
