import { cookies } from "next/headers";
import {
  BARBER_COOKIE,
  BARBER_PROFILE_COOKIE,
  verifyAdminSession,
} from "@/lib/admin-session";

export async function getBarberAccess(): Promise<boolean> {
  const jar = await cookies();
  // Accept existing barber sessions issued with a profile until they expire.
  return verifyAdminSession(
    jar.get(BARBER_COOKIE)?.value,
    Date.now(),
    "barber",
    jar.get(BARBER_PROFILE_COOKIE)?.value,
  );
}
