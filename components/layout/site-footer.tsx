import Link from "next/link";
import { CalendarDays, Camera, Clock, MapPin, MessageCircle } from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { BUSINESS } from "@/lib/constants";

const contactLink =
  "flex min-h-11 items-center gap-3 transition-colors hover:text-gold-bright";
const icon = "size-5 shrink-0 text-gold";

export function SiteFooter() {
  return (
    <footer className="border-t border-gold/25 bg-background">
      <div className="mx-auto grid max-w-6xl gap-6 px-6 py-10 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-10 sm:py-14 md:gap-16 md:px-8">
        <BrandLogo size="lg" />
        <address className="grid gap-1 border-t border-gold/30 pt-5 text-sm leading-relaxed text-silver not-italic sm:border-t-0 sm:border-l sm:pt-0 sm:pl-10 md:pl-16">
          <a
            href={`https://wa.me/${BUSINESS.whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className={contactLink}
          >
            <MessageCircle aria-hidden="true" className={icon} />
            <span>WhatsApp · {BUSINESS.phoneDisplay}</span>
          </a>
          <a
            href={BUSINESS.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={contactLink}
          >
            <MapPin aria-hidden="true" className={icon} />
            <span>{BUSINESS.address}</span>
          </a>
          <p className="flex min-h-11 items-center gap-3">
            <Clock aria-hidden="true" className={icon} />
            <span>Lun–Sáb · 9:00 a.m. – 8:00 p.m.</span>
          </p>
          <Link href="/reservar" className={contactLink}>
            <CalendarDays aria-hidden="true" className={icon} />
            <span>Reservar cita</span>
          </Link>
        </address>
      </div>
      <div className="border-t border-gold/20 bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 pt-6 pb-24 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:pb-6 md:px-8">
          <p>© {new Date().getFullYear()} {BUSINESS.name}</p>
          <p className="flex flex-col gap-1 sm:items-end">
            <span className="text-xs">Sitio web por</span>
            <a
              href="https://www.instagram.com/nuvolastudio.cr/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 w-fit items-center gap-2 font-mono text-xs font-semibold tracking-[0.16em] text-gold transition-colors hover:text-gold-bright"
            >
              NUVOLA STUDIO
              <Camera aria-hidden="true" className="size-4" />
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
