"use client";

import { useState, useTransition } from "react";
import { deactivateAdminBarberAction } from "@/actions/admin-barbers";

export function RemoveBarberButton({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove() {
    if (!window.confirm(
      `¿Eliminar a ${name} de las reservas? Se conservarán sus citas e ingresos.`,
    )) return;

    setError(null);
    startTransition(async () => {
      try {
        const result = await deactivateAdminBarberAction(id);
        if (!result.success) setError(result.error);
      } catch {
        setError("No se pudo eliminar el barbero. Intentá de nuevo.");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Eliminar barbero ${name}`}
        className="min-h-11 border border-border px-3 text-sm text-danger disabled:opacity-50"
        disabled={pending}
        onClick={remove}
      >
        {pending ? "Eliminando…" : "Eliminar barbero"}
      </button>
      {error && (
        <p role="alert" className="basis-full text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}
