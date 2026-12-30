import { walkInOptions } from "@/services/walk-in.service";
import type { Metadata } from "next";
import { requireAdmin, getAdminDayAction } from "@/actions/admin";
import { AdminDayBoard } from "@/features/admin/components/admin-day-board";
import { listActiveServices } from "@/services/appointment.service";
import { isValidYmd } from "@/utils/revenue";
import { todayYmd } from "@/services/admin-appointments.service";

export const metadata: Metadata = {
  title: "Agenda — COELI",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ date?: string }>;
};

export default async function AdminPage({ searchParams }: Props) {
  await requireAdmin();

  const params = await searchParams;
  const date =
    typeof params.date === "string" && isValidYmd(params.date)
      ? params.date
      : todayYmd();

  const result = await getAdminDayAction(date);

  if (!result.success) {
    return (
      <main className="bg-luxury flex min-h-dvh items-center justify-center px-4">
        <p className="text-danger">{result.error}</p>
      </main>
    );
  }

  const { appointments, ...stats } = result.data;
  const [services, options] = await Promise.all([
    listActiveServices(),
    walkInOptions(),
  ]);

  return (
    <main className="bg-luxury min-h-dvh">
      <AdminDayBoard
        services={services}
        options={options}
        date={stats.date}
        total={stats.total}
        upcoming={stats.upcoming}
        completed={stats.completed}
        revenueCrc={stats.revenueCrc}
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
          priceEstimated: a.priceEstimated,
          service: {
            ...a.service,
            priceCrc: a.priceCrc,
            durationMinutes: Math.round(
              (a.endAt.getTime() - a.startAt.getTime()) / 60000,
            ),
          },
          barber: a.barber,
        }))}
      />
    </main>
  );
}
