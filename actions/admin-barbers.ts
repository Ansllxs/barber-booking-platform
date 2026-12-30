"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAdminAuthenticated } from "@/actions/admin";
import { hashBarberPin } from "@/lib/barber-pin";
import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/types/booking";

const newBarberSchema = z.object({
  name: z.string().trim().min(2).max(80),
  pin: z.string().regex(/^\d{4}$/),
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
      error: "Ingresá el nombre y un PIN de cuatro dígitos.",
    };

  const { name, pin } = result.data;
  if (pin === "0000" || pin === process.env.COELI_ADMIN_PIN?.trim()) {
    return {
      success: false,
      error: "Elegí un PIN distinto de los accesos actuales.",
    };
  }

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
        accessPinHash: await hashBarberPin(pin),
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
