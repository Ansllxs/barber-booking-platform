import { redirect } from "next/navigation";
import { getBarberAccess, listBarberLoginProfiles } from "@/lib/barber-access";
import { AdminPinLogin } from "@/features/admin/components/admin-pin-login";

export const metadata = {
  title: "Acceso de barberos",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function BarberLoginPage() {
  if (await getBarberAccess()) redirect("/barberos");
  return (
    <AdminPinLogin role="barber" profiles={await listBarberLoginProfiles()} />
  );
}
