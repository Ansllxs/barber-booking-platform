import { redirect } from "next/navigation";
import { AdminServicesPanel } from "@/features/admin/components/admin-services-panel";
import { getBarberAccess } from "@/lib/barber-access";
import { listAdminServices } from "@/services/admin-config.service";

export const metadata = {
  title: "Servicios — Barberos COELI",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function BarberServicesPage() {
  if (!(await getBarberAccess())) redirect("/barberos/login");
  const services = await listAdminServices();
  return (
    <main className="bg-luxury min-h-dvh">
      <AdminServicesPanel
        role="barber"
        services={services.map(
          ({
            id,
            name,
            description,
            includes,
            priceCrc,
            durationMinutes,
            isActive,
            sortOrder,
          }) => ({
            id,
            name,
            description,
            includes,
            priceCrc,
            durationMinutes,
            isActive,
            sortOrder,
          }),
        )}
      />
    </main>
  );
}
