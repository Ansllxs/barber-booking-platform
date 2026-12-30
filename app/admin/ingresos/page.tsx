import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireAdmin } from "@/actions/admin";
import { AdminNav } from "@/features/admin/components/admin-nav";
import { todayYmd } from "@/services/admin-appointments.service";
import { getWeeklyRevenue } from "@/services/revenue.service";
import { isValidYmd, shiftYmd, weekBounds } from "@/utils/revenue";
import { formatCrc } from "@/utils/date";

export const metadata: Metadata = {
  title: "Ingresos — COELI",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const shortDate = (ymd: string) =>
  new Intl.DateTimeFormat("es-CR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ymd + "T00:00:00Z"));
const dayLabel = (ymd: string) =>
  new Intl.DateTimeFormat("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(ymd + "T00:00:00Z"));

export default async function RevenuePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  await requireAdmin();
  const { week } = await searchParams;
  const today = todayYmd();
  const current = weekBounds(today).monday;
  const anchor =
    typeof week === "string" &&
    isValidYmd(week) &&
    weekBounds(week).monday <= current
      ? week
      : current;
  const r = await getWeeklyRevenue(anchor);
  const isCurrent = r.monday === current;
  const max = Math.max(1, ...r.daily.map((d) => d.revenueCrc));
  return (
    <main className="bg-luxury min-h-dvh">
      <div className="mx-auto w-full max-w-5xl px-5 py-5 md:px-8 md:py-6">
        <AdminNav subtitle="Ingresos de servicios realizados" />
        <div className="mt-5 flex items-stretch gap-2">
          <Link
            aria-label="Semana anterior"
            href={`/admin/ingresos?week=${shiftYmd(r.monday, -7)}`}
            className="flex w-12 shrink-0 items-center justify-center border border-border bg-surface text-silver"
          >
            <ChevronLeft />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center border border-border bg-surface px-3 py-3 text-center">
            <h2 className="text-base font-medium text-silver-bright md:text-lg">
              {shortDate(r.monday)} – {shortDate(r.saturday)}
            </h2>
            {isCurrent ? (
              <p className="text-xs text-muted">Semana actual</p>
            ) : (
              <Link
                href="/admin/ingresos"
                className="text-xs text-silver underline"
              >
                Ir a semana actual
              </Link>
            )}
          </div>
          {isCurrent ? (
            <span
              aria-label="No hay una semana posterior disponible"
              className="flex w-12 shrink-0 items-center justify-center border border-border bg-surface text-muted opacity-40"
            >
              <ChevronRight />
            </span>
          ) : (
            <Link
              aria-label="Semana siguiente"
              href={`/admin/ingresos?week=${shiftYmd(r.monday, 7)}`}
              className="flex w-12 shrink-0 items-center justify-center border border-border bg-surface text-silver"
            >
              <ChevronRight />
            </Link>
          )}
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          {today > r.saturday
            ? "Semana cerrada · hasta el sábado inclusive"
            : "Cierre al finalizar el sábado"}{" "}
          · Hora de Costa Rica
        </p>
        <form
          action="/admin/ingresos"
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <label htmlFor="week" className="text-sm text-muted">
            Buscar semana
          </label>
          <input
            id="week"
            name="week"
            type="date"
            defaultValue={r.monday}
            key={r.monday}
            max={today}
            required
            className="min-h-11 border border-border bg-surface px-3 text-sm text-silver"
          />
          <button
            className="min-h-11 border border-border bg-surface px-4 text-sm text-silver"
            type="submit"
          >
            Ir
          </button>
        </form>
        <section className="mt-5 border border-border bg-surface p-5 text-center">
          <p className="text-sm text-muted">Total generado</p>
          <p className="mt-2 break-words font-display text-4xl text-silver-bright md:text-5xl">
            {formatCrc(r.revenueCrc)}
          </p>
          <p className="mt-1 text-sm text-muted">
            {r.count === 1
              ? "1 servicio realizado"
              : r.count + " servicios realizados"}
          </p>
        </section>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="border border-border bg-surface p-4">
            <p className="text-sm text-muted">Barbería</p>
            <p className="mt-1 break-words text-2xl text-silver-bright">
              {formatCrc(r.shopCrc)}
            </p>
          </div>
          <div className="border border-border bg-surface p-4">
            <p className="text-sm text-muted">Barberos</p>
            <p className="mt-1 text-2xl text-silver-bright">
              {formatCrc(r.barberCrc)}
            </p>
          </div>
        </div>
        {r.estimatedCount > 0 && (
          <p className="mt-3 border border-border bg-surface p-3 text-sm text-muted">
            Precios históricos estimados · {r.estimatedCount}. Revisa los montos
            en la agenda del día correspondiente.
          </p>
        )}
        <section className="mt-5 border border-border bg-surface p-4 md:p-5">
          <h2 className="mb-3 text-lg text-silver-bright">Ingresos por día</h2>
          {r.daily.map((d) => (
            <Link
              key={d.date}
              href={`/admin/ingresos/agenda?date=${d.date}`}
              className="block border-t border-border py-3 hover:bg-background"
            >
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span className="capitalize text-silver">
                  {dayLabel(d.date)}
                </span>
                <span className="text-silver-bright">
                  {formatCrc(d.revenueCrc)}
                </span>
              </div>
              <div className="mt-2 h-1.5 bg-background">
                <div
                  className="h-full bg-silver/60"
                  style={{ width: `${(100 * d.revenueCrc) / max}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-muted">
                {d.count === 1 ? "1 servicio" : d.count + " servicios"}
                {d.estimatedCount
                  ? ` · Precios estimados (${d.estimatedCount})`
                  : ""}
              </p>
            </Link>
          ))}
        </section>
        <section className="mt-5 border border-border bg-surface p-4 md:p-5">
          <h2 className="mb-3 text-lg text-silver-bright">Por barbero</h2>
          {r.byBarber.length === 0 ? (
            <p className="text-sm text-muted">
              Sin servicios realizados esta semana.
            </p>
          ) : (
            r.byBarber.map((b) => (
              <div key={b.id} className="border-t border-border py-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="text-silver-bright">{b.name}</p>
                  <p className="text-silver">{formatCrc(b.revenueCrc)}</p>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {b.count === 1 ? "1 servicio" : b.count + " servicios"} ·
                  Barbería {formatCrc(b.shopCrc)} · Barbero{" "}
                  {formatCrc(b.barberCrc)}
                </p>
              </div>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
