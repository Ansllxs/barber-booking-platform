"use server";

import { saveWalkIn, walkInSchema } from "@/services/walk-in.service";
import {
  ADMIN_COOKIE,
  BARBER_COOKIE,
  BARBER_PROFILE_COOKIE,
  type PanelRole,
  SESSION_AGE_SECONDS,
  createAdminSession,
  verifyAdminSession,
} from "@/lib/admin-session";
import { authenticateBarber, getBarberAccess } from "@/lib/barber-access";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  getAdminDayStats,
  changeAppointmentService,
  AdminAppointmentError,
  todayYmd,
  updateAppointmentNotes,
  updateAppointmentStatus,
} from "@/services/admin-appointments.service";
import { sendAdminCustomerOutreach } from "@/services/whatsapp.service";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import type { ActionResult } from "@/types/booking";

const BARBER_PIN = "0000";

async function getAgendaAccess(): Promise<{ barberId?: string } | null> {
  if (await isAdminAuthenticated()) return {};
  const barber = await getBarberAccess();
  return barber ? { barberId: barber.id } : null;
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  return verifyAdminSession(jar.get(ADMIN_COOKIE)?.value);
}

export async function requireAdmin() {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }
}

export async function adminLoginAction(
  pin: string,
  role: PanelRole = "admin",
  barberId?: string,
): Promise<ActionResult<{ ok: true }>> {
  if (role !== "admin" && role !== "barber")
    return { success: false, error: "Acceso inválido" };
  const limited = rateLimit("panel-login-" + role, 10, 60_000);
  if (!limited.success) {
    return { success: false, error: "Demasiados intentos. Espera un minuto." };
  }

  if (typeof pin !== "string" || !/^\d{4}$/.test(pin.trim())) {
    return { success: false, error: "PIN incorrecto" };
  }
  let profileId: string | undefined;
  let session: string;
  try {
    if (role === "barber") {
      const profile = await authenticateBarber(pin.trim(), barberId);
      if (!profile)
        return { success: false, error: "PIN o barbero incorrecto" };
      profileId = profile.id;
    } else {
      const expected = process.env.COELI_ADMIN_PIN?.trim();
      if (!expected || !/^\d{4}$/.test(expected) || expected === BARBER_PIN) {
        return {
          success: false,
          error: "El acceso administrativo no está configurado.",
        };
      }
      if (pin.trim() !== expected)
        return { success: false, error: "PIN incorrecto" };
    }
    session = await createAdminSession(Date.now(), role, profileId);
  } catch {
    return {
      success: false,
      error: "No se pudo iniciar sesión. Intentá de nuevo.",
    };
  }
  const jar = await cookies();
  const sessionOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_AGE_SECONDS,
  };
  if (profileId) {
    jar.delete(ADMIN_COOKIE);
    jar.set(BARBER_PROFILE_COOKIE, profileId, sessionOptions);
    jar.set(BARBER_COOKIE, session, sessionOptions);
  } else {
    jar.delete(BARBER_COOKIE);
    jar.delete(BARBER_PROFILE_COOKIE);
    jar.set(ADMIN_COOKIE, session, sessionOptions);
  }

  return { success: true, data: { ok: true } };
}

export async function adminLogoutAction() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

export async function barberLogoutAction() {
  const jar = await cookies();
  jar.delete(BARBER_COOKIE);
  jar.delete(BARBER_PROFILE_COOKIE);
  redirect("/barberos/login");
}

export async function getAdminDayAction(
  date?: string,
): Promise<
  ActionResult<Awaited<ReturnType<typeof getAdminDayStats>> & { date: string }>
> {
  if (!(await isAdminAuthenticated())) {
    return { success: false, error: "No autorizado" };
  }

  const dateYmd = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayYmd();

  try {
    const stats = await getAdminDayStats(dateYmd);
    return { success: true, data: { ...stats, date: dateYmd } };
  } catch (error) {
    console.error(error);
    return { success: false, error: "No se pudieron cargar las citas" };
  }
}

export async function setAppointmentStatusAction(input: {
  id: string;
  status: "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
}): Promise<ActionResult<{ id: string; status: string }>> {
  const access = await getAgendaAccess();
  if (!access) return { success: false, error: "No autorizado" };

  try {
    const updated = await updateAppointmentStatus(
      input.id,
      input.status,
      access.barberId,
    );

    // Al cancelar (u otros cambios), refrescar panel y flujo público de reserva
    // para que el horario vuelva a aparecer disponible de inmediato.
    revalidatePath("/admin");
    revalidatePath("/barberos");
    revalidatePath("/admin/ingresos");
    revalidatePath("/reservar");

    return {
      success: true,
      data: { id: updated.id, status: updated.status },
    };
  } catch (error) {
    console.error(error);
    return { success: false, error: "No se pudo actualizar la cita" };
  }
}

export async function setAppointmentNotesAction(input: {
  id: string;
  notes: string;
}): Promise<ActionResult<{ id: string; notes: string | null }>> {
  const access = await getAgendaAccess();
  if (!access) return { success: false, error: "No autorizado" };

  const notes = input.notes.trim().slice(0, 500);

  try {
    const updated = await updateAppointmentNotes(
      input.id,
      notes,
      access.barberId,
    );
    revalidatePath("/admin");
    revalidatePath("/barberos");
    return {
      success: true,
      data: { id: updated.id, notes: updated.notes },
    };
  } catch (error) {
    console.error(error);
    return { success: false, error: "No se pudo guardar la nota" };
  }
}

export async function contactCustomerWhatsAppAction(input: {
  appointmentId: string;
  kind?: "reminder" | "waiting" | "confirm";
}): Promise<ActionResult<{ ok: true }>> {
  if (!(await isAdminAuthenticated())) {
    return { success: false, error: "No autorizado" };
  }

  const limited = rateLimit(`admin-wa-${input.appointmentId}`, 8, 60_000);
  if (!limited.success) {
    return {
      success: false,
      error: "Esperá un momento antes de enviar otro mensaje.",
    };
  }

  try {
    const result = await sendAdminCustomerOutreach(
      input.appointmentId,
      input.kind ?? "reminder",
    );

    if (!result.ok) {
      return {
        success: false,
        error:
          result.error ??
          "No se pudo enviar. El cliente debe haber recibido un mensaje reciente de COELI.",
      };
    }

    return { success: true, data: { ok: true } };
  } catch (error) {
    console.error(error);
    return { success: false, error: "No se pudo enviar el WhatsApp" };
  }
}

export async function changeAppointmentServiceAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const access = await getAgendaAccess();
  if (!access) return { success: false, error: "No autorizado" };
  const parsed = z
    .object({
      id: z.string().min(1),
      serviceId: z.string().min(1),
      expectedServiceId: z.string().min(1),
      expectedPriceCrc: z.number().int().nonnegative(),
      historicalPriceCrc: z.number().int().min(0).max(2_147_483_647).optional(),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Servicio o precio inválido" };
  try {
    const updated = await changeAppointmentService(
      access.barberId
        ? { ...parsed.data, historicalPriceCrc: undefined }
        : parsed.data,
      access.barberId,
    );
    revalidatePath("/admin");
    revalidatePath("/barberos");
    revalidatePath("/admin/ingresos");
    revalidatePath("/reservar");
    revalidatePath("/reservar/exito/" + updated.id);
    return { success: true, data: { id: updated.id } };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      error:
        error instanceof AdminAppointmentError
          ? error.message
          : "No se pudo cambiar el servicio. Vuelve a intentarlo.",
    };
  }
}

export async function saveWalkInAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const access = await getAgendaAccess();
  if (!access) return { success: false, error: "No autorizado" };
  const parsed = walkInSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, error: "Revisa los datos del servicio manual." };
  try {
    const saved = await saveWalkIn(parsed.data, access.barberId);
    revalidatePath("/admin");
    revalidatePath("/barberos");
    revalidatePath("/admin/ingresos");
    return { success: true, data: { id: saved.id } };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof AdminAppointmentError
          ? error.message
          : "No se pudo guardar. Actualiza la agenda y revisa si ya existe el registro.",
    };
  }
}
