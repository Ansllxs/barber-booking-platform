"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { changeAppointmentServiceAction } from "@/actions/admin";
import { formatCrc } from "@/utils/date";

export type ServiceOption = {
  id: string;
  name: string;
  priceCrc: number;
  durationMinutes: number;
};

export function AppointmentServiceEditor({
  showAmounts = true,
  id,
  current,
  services,
  estimated,
  completed,
}: {
  showAmounts?: boolean;
  id: string;
  current: ServiceOption;
  services: ServiceOption[];
  estimated: boolean;
  completed: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serviceId, setServiceId] = useState(current.id);
  const [price, setPrice] = useState(String(current.priceCrc));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const options = services.some((s) => s.id === current.id)
    ? services
    : [current, ...services];
  const selected = options.find((s) => s.id === serviceId);
  const changed = serviceId !== current.id;
  const valid =
    !estimated || (/^\d+$/.test(price) && Number(price) <= 2_147_483_647);

  async function save() {
    setSaving(true);
    setError("");
    try {
      const result = await changeAppointmentServiceAction({
        id,
        serviceId,
        expectedServiceId: current.id,
        expectedPriceCrc: selected?.priceCrc,
        ...(estimated ? { historicalPriceCrc: Number(price) } : {}),
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("No se pudo guardar. Vuelve a intentarlo.");
    } finally {
      setSaving(false);
    }
  }

  if (!open)
    return (
      <button
        type="button"
        onClick={() => {
          setServiceId(current.id);
          setPrice(String(current.priceCrc));
          setError("");
          setOpen(true);
        }}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 border border-border bg-background text-sm text-silver active:bg-surface-elevated"
      >
        <Pencil className="h-4 w-4" /> Cambiar servicio
      </button>
    );

  return (
    <div className="space-y-3 border border-border bg-background p-3">
      <label className="block space-y-1.5 text-sm text-muted">
        Cambiar servicio
        <select
          value={serviceId}
          disabled={saving}
          onChange={(e) => {
            const next = options.find((s) => s.id === e.target.value);
            setError("");
            setServiceId(e.target.value);
            setPrice(
              String(
                next?.id === current.id
                  ? current.priceCrc
                  : (next?.priceCrc ?? 0),
              ),
            );
          }}
          className="min-h-11 w-full min-w-0 max-w-full border border-border bg-surface px-3 text-foreground"
        >
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {showAmounts && (
                <>
                  {" "}
                  ·{" "}
                  {formatCrc(
                    s.id === current.id ? current.priceCrc : s.priceCrc,
                  )}
                </>
              )}
            </option>
          ))}
        </select>
      </label>
      {showAmounts &&
        (estimated ? (
          <label className="block space-y-1 text-sm text-muted">
            Precio realmente cobrado (₡)
            <input
              type="number"
              min="0"
              step="1"
              value={price}
              disabled={saving}
              onChange={(e) => setPrice(e.target.value)}
              className="min-h-11 w-full border border-border bg-surface px-3 text-foreground"
            />
            <span className="block text-xs">
              El precio histórico es estimado. Verifica el monto antes de
              guardar.
            </span>
          </label>
        ) : (
          <p className="text-sm text-muted">
            Nuevo precio:{" "}
            <strong className="text-silver-bright">
              {formatCrc(
                changed ? (selected?.priceCrc ?? 0) : current.priceCrc,
              )}
            </strong>
          </p>
        ))}
      {!completed && changed && (
        <p className="text-xs text-muted">
          Duración nueva · {selected?.durationMinutes} min
        </p>
      )}
      {completed && (
        <p className="text-xs text-muted">
          Se conservará el horario original de la cita atendida.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => setOpen(false)}
          className="min-h-11 border border-border text-sm text-muted"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={saving || !valid || (!changed && !estimated)}
          onClick={save}
          className="min-h-11 bg-silver text-sm font-medium text-black disabled:opacity-40"
        >
          {saving ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </div>
  );
}
