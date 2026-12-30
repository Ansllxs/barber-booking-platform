import { cookies } from "next/headers";
import { BARBER_COOKIE, verifyAdminSession } from "@/lib/admin-session";
import { prisma } from "@/lib/prisma";

export async function getBarberPanelProfile() {
  const slug = process.env.BARBER_PANEL_SLUG?.trim() || undefined;
  const barbers = await prisma.barber.findMany({
    where: { isActive: true, slug },
    select: { id: true, name: true },
    take: 2,
  });
  return barbers.length === 1 ? barbers[0] : null;
}

export async function getBarberAccess() {
  const jar = await cookies();
  if (
    !(await verifyAdminSession(
      jar.get(BARBER_COOKIE)?.value,
      Date.now(),
      "barber",
    ))
  )
    return null;
  return getBarberPanelProfile();
}
