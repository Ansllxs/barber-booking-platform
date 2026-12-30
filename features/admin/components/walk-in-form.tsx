"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { formatInTimeZone } from "date-fns-tz";
import { BUSINESS } from "@/lib/constants";
import { formatCrc } from "@/utils/date";
import { saveWalkInAction } from "@/actions/admin";
import type { ServiceOption } from "./appointment-service-editor";

export type WalkInOptions = Awaited<
  ReturnType<typeof import("@/services/walk-in.service").walkInOptions>
>;
type Existing = {
  id: string;
  version: string;
  customerName: string;
  notes: string | null;
  barberId: string;
  barber: { name: string };
  service: ServiceOption;
  startAt: string;
};
export function WalkInForm({
  date,
  services,
  options,
  record,
  showAmounts = true,
}: {
  date: string;
  services: ServiceOption[];
  options: WalkInOptions;
  record?: Existing;
  showAmounts?: boolean;
}) {
  const barbers =
    record && !options.barbers.some((b) => b.id === record.barberId)
      ? [...options.barbers, { id: record.barberId, name: record.barber.name }]
      : options.barbers;
  if (record && !services.some((s) => s.id === record.service.id))
    services = [...services, record.service];
  const [notes, setNotes] = useState("");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const singleBarberId = barbers.length === 1 ? barbers[0].id : "";
  const [barberId, setBarberId] = useState(singleBarberId);
  const [time, setTime] = useState("");
  const [id, setId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const field =
    "min-h-11 min-w-0 w-full border border-border bg-background px-3 text-sm text-foreground";
  const selected = services.find((s) => s.id === serviceId);
  function openForm() {
    setName(record?.customerName ?? "");
    setError("");
    setId(record ? record.id.slice(7) : crypto.randomUUID());
    setNotes(record?.notes ?? "");
    setServiceId(record?.service.id ?? services[0]?.id ?? "");
    setBarberId(record?.barberId ?? singleBarberId);

    setTime(
      record
        ? formatInTimeZone(record.startAt, BUSINESS.timezone, "HH:mm")
        : date === formatInTimeZone(new Date(), BUSINESS.timezone, "yyyy-MM-dd")
          ? formatInTimeZone(new Date(), BUSINESS.timezone, "HH:mm")
          : "09:00",
    );
    setOpen(true);
  }
  if (!open)
    return (
      <button
        type="button"
        disabled={!services.length || !barbers.length}
        onClick={openForm}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 border border-border bg-surface text-sm text-silver disabled:opacity-40"
      >
        {record ? (
          "Editar servicio manual"
        ) : (
          <>
            <Plus className="h-4 w-4" /> Agregar servicio manual
          </>
        )}
      </button>
    );
  return (
    <form
      className="@container mt-4 space-y-3 border border-border bg-surface p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        try {
          const result = await saveWalkInAction({
            id,
            customerName: name,
            serviceId,
            barberId,
            date,
            time,
            version: record?.version,
            expectedPriceCrc: selected?.priceCrc,
            notes,
          });
          if (!result.success) {
            setError(result.error);
            return;
          }
          setOpen(false);
          router.refresh();
        } catch {
          setError("No se pudo registrar. Intenta de nuevo.");
        } finally {
          setSaving(false);
        }
      }}
    >
      <h2 className="text-lg text-silver-bright">
        {record ? "Editar servicio manual" : "Agregar servicio manual"}
      </h2>
      <p className="text-sm text-muted">
        {showAmounts ? "Ingresos del" : "Servicio del"}{" "}
        {date.split("-").reverse().join("/")} · Sin notificaciones de reserva.
      </p>

      <div className="grid gap-3 @md:grid-cols-2">
        <label className="space-y-1 text-sm text-muted">
          Nombre
          <input
            className={field}
            required
            minLength={2}
            maxLength={80}
            value={name}
            disabled={saving}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="space-y-1 text-sm text-muted">
          Servicio
          <select
            className={field}
            required
            value={selected ? serviceId : ""}
            disabled={saving}
            onChange={(e) => {
              setServiceId(e.target.value);
            }}
          >
            {!selected && (
              <option value="" disabled>
                Selecciona un servicio disponible
              </option>
            )}
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {showAmounts && (
                  <>
                    {" "}
                    ·{" "}
                    {formatCrc(
                      record?.service.id === s.id
                        ? record.service.priceCrc
                        : s.priceCrc,
                    )}
                  </>
                )}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm text-muted">
          Barbero
          <select
            className={field}
            required
            value={barberId}
            disabled={saving}
            onChange={(e) => setBarberId(e.target.value)}
          >
            <option value="" disabled>
              Elegí quién atendió
            </option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm text-muted">
          Hora de inicio
          <input
            className={field}
            required
            type="time"
            value={time}
            disabled={saving}
            onChange={(e) => setTime(e.target.value)}
          />
        </label>
      </div>
      <label className="block text-sm text-muted">
        Notas (opcional)
        <textarea
          className={field}
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={saving}
        />
      </label>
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
          type="submit"
          disabled={saving || !selected || !barberId}
          className="min-h-11 bg-silver text-sm font-medium text-black disabled:opacity-40"
        >
          {saving
            ? "Guardando…"
            : record
              ? "Guardar cambios"
              : showAmounts
                ? "Registrar ingreso"
                : "Guardar servicio"}
        </button>
      </div>
    </form>
  );
}
