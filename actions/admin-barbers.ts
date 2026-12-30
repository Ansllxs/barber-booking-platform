"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAdminAuthenticated } from "@/actions/admin";
import { prisma } from "@/lib/prisma";
import { deactivateBarber } from "@/services/admin-barbers.service";
import type { ActionResult } from "@/types/booking";

const newBarberSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export async function createAdminBarberAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  if (!(await isAdminAuthenticated()))
    return { success: false, error: "No autorizado" };
  const result = newBarberSchema.safeParse(input);
  if (!result.success)
    return {
      success: false,
      error: "Ingresá el nombre del barbero.",
    };

  const { name } = result.data;

  try {
    const slugBase =
      name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "barbero";
    const barber = await prisma.barber.create({
      data: {
        name,
        slug: slugBase + "-" + randomUUID().slice(0, 8),
        sortOrder: 100,
      },
      select: { id: true },
    });
    revalidatePath("/admin/barberos");
    revalidatePath("/admin/horarios");
    revalidatePath("/barberos/login");
    revalidatePath("/reservar");
    return { success: true, data: barber };
  } catch (error) {
    console.error(
      "No se pudo crear el perfil de barbero",
      error instanceof Error ? error.name : "Error desconocido",
    );
    return {
      success: false,
      error: "No se pudo agregar el barbero. Intentá de nuevo.",
    };
  }
}

export async function deactivateAdminBarberAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  if (!(await isAdminAuthenticated()))
    return { success: false, error: "No autorizado" };

  const result = z.string().trim().min(1).max(128).safeParse(input);
  if (!result.success)
    return { success: false, error: "Seleccioná un barbero válido." };

  try {
    const outcome = await deactivateBarber(result.data);
    if (outcome.success) {
      revalidatePath("/admin/barberos");
      revalidatePath("/admin/horarios");
      revalidatePath("/barberos");
      revalidatePath("/barberos/horarios");
      revalidatePath("/reservar");
    }
    return outcome;
  } catch (error) {
    console.error(
      "No se pudo desactivar el perfil de barbero",
      error instanceof Error ? error.name : "Error desconocido",
    );
    return {
      success: false,
      error: "No se pudo eliminar el barbero. Actualizá la página e intentá de nuevo.",
    };
  }
}
