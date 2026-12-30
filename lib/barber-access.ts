import { cookies } from "next/headers";
import {
  BARBER_COOKIE,
  BARBER_PROFILE_COOKIE,
  verifyAdminSession,
} from "@/lib/admin-session";
import { matchesBarberPin } from "@/lib/barber-pin";
import { prisma } from "@/lib/prisma";

const profile = { id: true, name: true, slug: true } as const;

async function getLegacyBarber() {
  const slug = process.env.BARBER_PANEL_SLUG?.trim() || undefined;
  const barbers = await prisma.barber.findMany({
    where: { isActive: true, slug, accessPinHash: null },
    select: profile,
    take: 2,
  });
  return barbers.length === 1 ? barbers[0] : null;
}

export async function listBarberLoginProfiles() {
  const [legacy, registered] = await Promise.all([
    getLegacyBarber(),
    prisma.barber.findMany({
      where: { isActive: true, accessPinHash: { not: null } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);
  return legacy
    ? [{ id: legacy.id, name: legacy.name }, ...registered]
    : registered;
}

export async function authenticateBarber(pin: string, profileId?: string) {
  if (!profileId || pin === "0000") {
    const legacy = await getLegacyBarber();
    return pin === "0000" && legacy && (!profileId || legacy.id === profileId)
      ? legacy
      : null;
  }
  const selected = await prisma.barber.findUnique({
    where: { id: profileId, isActive: true },
    select: { ...profile, accessPinHash: true },
  });
  if (
    !selected?.accessPinHash ||
    !(await matchesBarberPin(pin, selected.accessPinHash))
  )
    return null;
  return { id: selected.id, name: selected.name, slug: selected.slug };
}

export async function getBarberAccess() {
  const jar = await cookies();
  const profileId = jar.get(BARBER_PROFILE_COOKIE)?.value;
  if (
    !(await verifyAdminSession(
      jar.get(BARBER_COOKIE)?.value,
      Date.now(),
      "barber",
      profileId,
    ))
  )
    return null;
  return profileId
    ? prisma.barber.findUnique({
        where: { id: profileId, isActive: true },
        select: profile,
      })
    : getLegacyBarber();
}
