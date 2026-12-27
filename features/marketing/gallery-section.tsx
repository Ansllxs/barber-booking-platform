"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useInView, useReducedMotion } from "framer-motion";
import { GALLERY_IMAGES } from "@/features/marketing/gallery-data";

const SPEED = 48;
const PHOTO_LOOP = [...GALLERY_IMAGES, ...GALLERY_IMAGES];

export function GallerySection() {
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const offset = useRef(0);
  const drag = useRef<{ id: number; x: number; offset: number } | null>(null);
  const reducedMotion = useReducedMotion();
  const inView = useInView(viewport);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const playing = reducedMotion === false && !paused;

  function moveTo(position: number) {
    const element = track.current;
    if (!element) return;
    const distance = element.scrollWidth / 2;
    if (!distance) return;
    offset.current = ((position % distance) + distance) % distance;
    element.style.transform = `translate3d(${-offset.current}px, 0, 0)`;
  }

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const observer = new ResizeObserver(() => moveTo(offset.current));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !inView || hovered) return;
    let frame = 0;
    let lastTime = performance.now();

    function advance(time: number) {
      const elapsed = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;
      if (!drag.current && !document.hidden)
        moveTo(offset.current + SPEED * elapsed);
      frame = requestAnimationFrame(advance);
    }

    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [playing, inView, hovered]);

  function step(direction: number) {
    const card = track.current?.firstElementChild;
    if (!card) return;
    setPaused(true);
    moveTo(offset.current + direction * card.getBoundingClientRect().width);
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      offset: offset.current,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (start?.id === event.pointerId)
      moveTo(start.offset + start.x - event.clientX);
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  return (
    <section
      id="galeria"
      aria-labelledby="galeria-titulo"
      className="scroll-mt-20 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 px-4 sm:mb-8 sm:px-6 md:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-gold">
            Galería
          </p>
          <h2
            id="galeria-titulo"
            className="font-display mt-3 text-4xl text-silver-bright sm:text-5xl"
          >
            Cortes reales
          </h2>
        </header>

        <p id="galeria-instrucciones" className="sr-only">
          Usa las flechas del teclado para recorrer las fotos. Pulsa Espacio
          para pausar o reanudar el movimiento.
        </p>
        <div
          ref={viewport}
          role="region"
          aria-roledescription="carrusel"
          aria-describedby="galeria-instrucciones"
          aria-labelledby="galeria-titulo"
          tabIndex={0}
          className="@container cursor-grab touch-pan-y overflow-hidden focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-gold active:cursor-grabbing"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
          onKeyDown={(event) => {
            if (event.key === " ") {
              event.preventDefault();
              setPaused((value) => !value);
              return;
            }
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            step(event.key === "ArrowLeft" ? -1 : 1);
          }}
        >
          <div
            ref={track}
            className="flex w-max select-none will-change-transform"
          >
            {PHOTO_LOOP.map((photo, index) => {
              const duplicate = index >= GALLERY_IMAGES.length;
              return (
                <figure
                  key={photo.src + index}
                  aria-hidden={duplicate || undefined}
                  className="w-[78cqw] shrink-0 pr-3 sm:w-[42cqw] sm:pr-4 lg:w-[35cqw]"
                >
                  <div className="relative aspect-[3/4] overflow-hidden border border-gold/25 bg-surface">
                    <Image
                      src={photo.src}
                      alt={duplicate ? "" : photo.alt}
                      fill
                      draggable={false}
                      sizes="(max-width: 639px) 78vw, (max-width: 1023px) 42vw, (max-width: 1151px) 35vw, 404px"
                      className="object-cover"
                    />
                  </div>
                  <figcaption className="pt-3 text-sm text-silver">
                    {photo.title}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </div>
        <div className="mt-8 flex justify-center px-4">
          <Link
            href="/reservar"
            className="inline-flex min-h-12 w-full max-w-xs items-center justify-center bg-gold px-8 text-sm font-medium text-[#1a1408] transition hover:bg-gold-bright sm:w-auto"
          >
            Reservar cita
          </Link>
        </div>
      </div>
    </section>
  );
}
