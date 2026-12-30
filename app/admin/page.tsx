import { redirect } from "next/navigation";
import { requireAdmin } from "@/actions/admin";

export default async function AdminPage() {
  await requireAdmin();
  redirect("/admin/ingresos");
}
