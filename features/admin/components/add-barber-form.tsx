"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAdminBarberAction } from "@/actions/admin-barbers";

const field =
  "min-h-12 w-full border border-border bg-background px-3 text-foreground";

export function AddBarberForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="mt-6 space-y-4 border border-border bg-surface p-4 sm:p-6"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        setError(null);
        setCreatedId(null);
        setPending(true);
        try {
          const result = await createAdminBarberAction({
            name: data.get("name"),
            pin: data.get("pin"),
          });
          if (!result.success) {
            setError(result.error);
            return;
          }
          form.reset();
          setCreatedId(result.data.id);
          router.refresh();
        } catch {
          setError("No se pudo agregar el barbero. Intentá de nuevo.");
        } finally {
          setPending(false);
        }
      }}
    >
      <h2 className="font-display text-2xl text-silver-bright">
        Agregar nuevo barbero
      </h2>
      <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm text-silver">
          Nombre
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            className={field}
          />
        </label>
        <label className="space-y-1.5 text-sm text-silver">
          PIN del barbero
          <input
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="[0-9]{4}"
            autoComplete="new-password"
            minLength={4}
            maxLength={4}
            required
            className={field}
          />
        </label>
      </fieldset>
      <p className="text-sm text-muted">
        Usá cuatro dígitos. Después de crear el perfil, configurá su horario
        para habilitar las reservas.
      </p>
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 w-full bg-silver px-4 text-sm font-medium text-black disabled:opacity-50 sm:w-auto"
      >
        {pending ? "Guardando…" : "Agregar barbero"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {createdId && (
        <p role="status" className="text-sm text-silver">
          Barbero agregado.{" "}
          <Link
            className="text-gold underline"
            href={"/admin/horarios?barber=" + encodeURIComponent(createdId)}
          >
            Configurar su horario
          </Link>
        </p>
      )}
    </form>
  );
}
