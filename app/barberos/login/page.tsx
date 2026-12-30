import { AdminPinLogin } from "@/features/admin/components/admin-pin-login";

export const metadata = {
  title: "Acceso de barberos",
  robots: { index: false, follow: false },
};

export default function BarberLoginPage() {
  return <AdminPinLogin role="barber" />;
}
