import { redirect } from "next/navigation";
import { AdminHoursPanel } from "@/features/admin/components/admin-hours-panel";
import { getBarberAccess } from "@/lib/barber-access";
import { getAdminBusinessHours } from "@/services/admin-config.service";

export const metadata = {
  title: "Horarios — Barberos COELI",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function BarberHoursPage({
  searchParams,
}: {
  searchParams: Promise<{ barber?: string }>;
}) {
  if (!(await getBarberAccess())) redirect("/barberos/login");
  const { barber: requested } = await searchParams;
  const { barber, barbers, days } = await getAdminBusinessHours(requested);
  return (
    <main className="bg-luxury min-h-dvh">
      <AdminHoursPanel
        role="barber"
        selectedBarberId={barber?.id ?? null}
        barbers={barbers}
        initialDays={days}
      />
    </main>
  );
}
