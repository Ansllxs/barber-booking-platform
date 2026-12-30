import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/types/booking";

export async function deactivateBarber(
  id: string,
): Promise<ActionResult<{ id: string }>> {
  return prisma.$transaction(async (tx) => {
    const barber = await tx.barber.findUnique({
      where: { id },
      select: { isActive: true },
    });
    if (!barber) return { success: false, error: "No encontramos al barbero." };
    if (!barber.isActive) return { success: true, data: { id } };

    const appointments = await tx.appointment.count({
      where: {
        barberId: id,
        status: { in: ["PENDING", "CONFIRMED"] },
        endAt: { gt: new Date() },
      },
    });
    if (appointments > 0) {
      return {
        success: false,
        error: "Este barbero tiene citas pendientes o confirmadas por atender. Resolvelas en la agenda antes de eliminarlo.",
      };
    }

    await tx.barber.update({ where: { id }, data: { isActive: false } });
    return { success: true, data: { id } };
  }, { isolationLevel: "Serializable" });
}
