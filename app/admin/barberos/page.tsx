import Link from "next/link";
import { requireAdmin } from "@/actions/admin";
import { AddBarberForm } from "@/features/admin/components/add-barber-form";
import { AdminNav } from "@/features/admin/components/admin-nav";
import { listAdminBarbers } from "@/services/admin-config.service";

export const metadata = {
  title: "Barberos — Admin COELI",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminBarbersPage() {
  await requireAdmin();
  const barbers = await listAdminBarbers();
  return (
    <main className="bg-luxury min-h-dvh">
      <div className="mx-auto w-full max-w-5xl px-5 py-5 md:px-8 md:py-6">
        <AdminNav subtitle="Equipo de barbería" />
        <AddBarberForm />
        <section aria-labelledby="active-barbers-title" className="mt-6">
          <h2
            id="active-barbers-title"
            className="font-display mb-3 text-2xl text-silver-bright"
          >
            Barberos activos
          </h2>
          <ul className="divide-y divide-border border border-border bg-surface">
            {barbers.map((barber) => (
              <li
                key={barber.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-silver"
              >
                <span>{barber.name}</span>
                <Link
                  className="text-sm text-gold underline"
                  href={
                    "/admin/horarios?barber=" + encodeURIComponent(barber.id)
                  }
                >
                  Ver horario
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
