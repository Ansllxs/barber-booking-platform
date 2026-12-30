"use server";

import { revalidatePath } from "next/cache";
import { getBarberAccess } from "@/lib/barber-access";
import { isAdminAuthenticated } from "@/actions/admin";
import {
  getAdminBusinessHours,
  listAdminServices,
  saveAdminBusinessHours,
  setServiceActive,
  upsertAdminService,
  type DayHoursInput,
} from "@/services/admin-config.service";
import type { ActionResult } from "@/types/booking";

async function configurationAccess(): Promise<{ barberId?: string } | null> {
  if (await isAdminAuthenticated()) return {};
  const barber = await getBarberAccess();
  return barber ? { barberId: barber.id } : null;
}

function revalidatePublic() {
  revalidatePath("/admin");
  revalidatePath("/barberos");
  revalidatePath("/admin/servicios");
  revalidatePath("/admin/horarios");
  revalidatePath("/barberos/servicios");
  revalidatePath("/barberos/horarios");
  revalidatePath("/reservar");
  revalidatePath("/");
}

export async function getAdminServicesAction(): Promise<
  ActionResult<Awaited<ReturnType<typeof listAdminServices>>>
> {
  if (!(await configurationAccess()))
    return { success: false, error: "No autorizado" };
  try {
    const data = await listAdminServices();
    return { success: true, data };
  } catch (error) {
    console.error(error);
    return { success: false, error: "No se pudieron cargar los servicios" };
  }
}

export async function saveAdminServiceAction(input: {
  id?: string;
  name: string;
  description?: string;
  includesText?: string;
  priceCrc: number;
  durationMinutes: number;
  isActive: boolean;
  sortOrder: number;
}): Promise<ActionResult<{ id: string }>> {
  if (!(await configurationAccess()))
    return { success: false, error: "No autorizado" };

  try {
    const includes = (input.includesText ?? "")
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    const saved = await upsertAdminService({
      id: input.id,
      name: input.name,
      description: input.description,
      includes,
      priceCrc: input.priceCrc,
      durationMinutes: input.durationMinutes,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    });

    revalidatePublic();
    return { success: true, data: { id: saved.id } };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo guardar",
    };
  }
}

export async function toggleServiceActiveAction(input: {
  id: string;
  isActive: boolean;
}): Promise<ActionResult<{ id: string }>> {
  if (!(await configurationAccess()))
    return { success: false, error: "No autorizado" };

  try {
    const saved = await setServiceActive(input.id, input.isActive);
    revalidatePublic();
    return { success: true, data: { id: saved.id } };
  } catch (error) {
    console.error(error);
    return { success: false, error: "No se pudo actualizar el servicio" };
  }
}

export async function getAdminHoursAction(
  barberId?: string,
): Promise<ActionResult<Awaited<ReturnType<typeof getAdminBusinessHours>>>> {
  const access = await configurationAccess();
  if (!access || (access.barberId && barberId && access.barberId !== barberId))
    return { success: false, error: "No autorizado" };
  try {
    const data = await getAdminBusinessHours(
      access.barberId ?? barberId,
      Boolean(access.barberId),
    );
    return { success: true, data };
  } catch (error) {
    console.error(error);
    return { success: false, error: "No se pudieron cargar los horarios" };
  }
}

export async function saveAdminHoursAction(
  days: DayHoursInput[],
  barberId: string,
): Promise<ActionResult<{ ok: true }>> {
  const access = await configurationAccess();
  if (
    !access ||
    typeof barberId !== "string" ||
    !barberId ||
    (access.barberId && access.barberId !== barberId)
  )
    return { success: false, error: "No autorizado" };

  try {
    await saveAdminBusinessHours(days, barberId);
    revalidatePublic();
    return { success: true, data: { ok: true } };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo guardar",
    };
  }
}
