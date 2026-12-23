"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import type { CockpitControls, LeatherPattern, ViewName } from "./cockpit-scene";
import CoverBrand from "./cover-brand";

const colors = [
  { name: "Konyak", tone: "#a66d46" },
  { name: "Grafit", tone: "#343c42" },
  { name: "Krem", tone: "#d1b793" },
  { name: "Bordo", tone: "#843e42" },
];
const views: { id: ViewName; label: string; detail: string; number: string }[] = [
  { id: "driver", label: "Haydovchi", detail: "Rul va old panel", number: "01" },
  { id: "seat", label: "O‘rindiq", detail: "Material va tikuv", number: "02" },
  { id: "door", label: "Eshik", detail: "Salon qoplamasi", number: "03" },
];
type Status = "idle" | "loading" | "ready" | "unavailable";
export type CockpitPhoto = { view: ViewName; src: string; alt: string };
type Props = { photo?: string; photoAlt: string; photos: CockpitPhoto[] };

export default function CockpitShowroom({ photo, photoAlt, photos }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  const controller = useRef<CockpitControls | null>(null);
  const attempted = useRef(false);
  const drag = useRef<{ id: number; x: number; y: number; startX: number; startY: number } | null>(null);
  const [requested, setRequested] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [view, setView] = useState<ViewName>("driver");
  const [color, setColor] = useState(colors[0]);
  const [pattern, setPattern] = useState<LeatherPattern>("quilt");
  const [photoIndex, setPhotoIndex] = useState(0);
  const availablePhotos = photos.filter((entry) => entry.view === view);
  const activePhotos = availablePhotos.length ? availablePhotos : (photo ? [{ view, src: photo, alt: photoAlt }] : []);
  const activePhoto = activePhotos[photoIndex % Math.max(1, activePhotos.length)];
  const photoMode = status !== "ready";
  function stepPhoto(offset: number) {
    if (activePhotos.length > 1) setPhotoIndex((current) => (current + offset + activePhotos.length) % activePhotos.length);
  }

  const start = useCallback(() => {
    attempted.current = true;
    setStatus("loading");
    setRequested(true);
  }, []);

  // Desktop: activate only once when the stage is on screen. Mobile, low data
  // and reduced-motion devices keep the real photo until the user starts 3D.
  useEffect(() => {
    const block = root.current;
    if (!block || attempted.current) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    if (!matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches || nav.connection?.saveData || (nav.deviceMemory && nav.deviceMemory <= 2)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio >= .25 && !attempted.current) {
        observer.disconnect();
        start();
      }
    }, { threshold: [.25] });
    observer.observe(block);
    return () => observer.disconnect();
  }, [start]);

  useEffect(() => {
    if (!requested || !canvasHost.current) return;
    const host = canvasHost.current;
    let cancelled = false;
    let instance: CockpitControls | null = null;
    // This import never blocks the server-rendered H1, content, or real photo.
    void import("./cockpit-scene").then(({ createCockpit }) => {
      if (cancelled) return;
      try {
        instance = createCockpit(host, () => {
          if (!cancelled) {
            setStatus("unavailable");
            setRequested(false);
          }
        });
        controller.current = instance;
        setView("driver");
        setColor(colors[0]);
        setPattern("quilt");
        setStatus("ready");
      } catch {
        host.replaceChildren();
        setStatus("unavailable");
        setRequested(false);
      }
    }).catch(() => {
      if (!cancelled) {
        setStatus("unavailable");
        setRequested(false);
      }
    });
    return () => {
      cancelled = true;
      instance?.dispose();
      if (controller.current === instance) controller.current = null;
    };
  }, [requested]);

  function changeView(next: ViewName) {
    controller.current?.view(next);
    setView(next);
    setPhotoIndex(0);
  }
  function chooseColor(next: typeof colors[number]) {
    controller.current?.leather(next.tone, pattern);
    setColor(next);
  }
  function choosePattern(next: LeatherPattern) {
    controller.current?.leather(color.tone, next);
    setPattern(next);
  }
  function reset() {
    controller.current?.view("driver");
    controller.current?.leather(colors[0].tone, "quilt");
    setView("driver");setColor(colors[0]);setPattern("quilt");setPhotoIndex(0);
  }
  function end() {
    attempted.current = true;
    setRequested(false);setStatus("idle");
  }
  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = drag.current;
    if (!previous || previous.id !== event.pointerId) return;
    if (status === "ready") controller.current?.look((event.clientX - previous.x) * .005, (event.clientY - previous.y) * .0045);
    drag.current = { ...previous, x: event.clientX, y: event.clientY };
  }
  function pointerEnd(event: PointerEvent<HTMLDivElement>) {
    const previous = drag.current;
    if (!previous || previous.id !== event.pointerId) return;
    if (photoMode && event.type === "pointerup") {
      const dx = event.clientX - previous.startX;
      const dy = event.clientY - previous.startY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) stepPhoto(dx < 0 ? 1 : -1);
    }
    drag.current = null;
  }
  function keyboardLook(event: KeyboardEvent<HTMLDivElement>) {
    if (photoMode) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();stepPhoto(event.key === "ArrowLeft" ? -1 : 1);
      } else if (event.key === "Home") { event.preventDefault();setPhotoIndex(0); }
      return;
    }
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [.13,0], ArrowRight: [-.13,0], ArrowUp: [0,.1], ArrowDown: [0,-.1],
    };
    if (moves[event.key]) {
      event.preventDefault();
      controller.current?.look(...moves[event.key]);
    } else if (event.key === "Home") {
      event.preventDefault();reset();
    }
  }

  return (
    <div className="cockpit-showroom" ref={root} data-status={status}>
      <div className="cockpit-stage">
        {activePhoto ? (
          <figure className="cockpit-fallback-photo" aria-hidden={status === "ready"}>
            <Image src={activePhoto.src} alt={activePhoto.alt} width={1200} height={900} sizes="100vw" unoptimized loading="eager" fetchPriority="high" />
            <CoverBrand />
            <figcaption><strong>{activePhoto.alt}</strong><span>Haqiqiy ustaxona surati</span></figcaption>
          </figure>
        ) : <div className="cockpit-fallback-empty">AVTOCHEXOL.UZ · Interaktiv salon</div>}
        <div
          ref={canvasHost}
          className={`cockpit-render${photoMode ? " cockpit-render-photo" : " cockpit-render-ready"}`}
          role="region"
          aria-label={photoMode ? "Haqiqiy foto tur. Rasmlarni chapga yoki o‘ngga suring yoki yo‘nalish tugmalaridan foydalaning." : "3D avtomobil saloni konsepti. Ko‘rinishni suring yoki klaviaturadagi yo‘nalish tugmalaridan foydalaning."}
          tabIndex={0}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerEnd}
          onPointerCancel={pointerEnd}
          onLostPointerCapture={pointerEnd}
          onKeyDown={keyboardLook}
        />
        <div className="cockpit-stage-top">
          <span className="cockpit-mode"><span className="cockpit-dot" /> {status === "ready" ? "3D SALON · KONSEPT" : "HAQIQIY FOTO TUR"}</span>
          {status === "ready" ? <button type="button" className="cockpit-exit" onClick={end}>Foto tur ×</button> : (
            <button type="button" className="cockpit-launch cockpit-launch-compact" onClick={status === "loading" ? end : start}>
              {status === "loading" ? "3D yuklanmoqda · Bekor qilish" : status === "unavailable" ? "3D qayta ochish" : "3D salonni ochish"} <span aria-hidden="true">↗</span>
            </button>
          )}
        </div>
        <div className="cockpit-stage-bottom" aria-hidden="true">
          <span>{photoMode ? "‹  FOTO TUR · CHAP/O‘NGGA SURING  ›" : "‹  SICHQONCHA / BARMOQ BILAN SURING  ›"}</span>
          {status === "ready" && <span>{views.find((entry) => entry.id === view)?.detail}</span>}
        </div>
      </div>

      <div className="cockpit-console">
        <div className="cockpit-console-zone">
          <span className="cockpit-control-caption">01 / KO‘RINISH</span>
          <div className="cockpit-view-buttons" role="group" aria-label="Salon ko‘rinishi">
            {views.map((entry) => (
              <button key={entry.id} type="button" disabled={photoMode && !photos.some((item) => item.view === entry.id)} aria-pressed={view === entry.id} className="cockpit-view" onClick={() => changeView(entry.id)}>
                <span aria-hidden="true">{entry.number}</span><strong>{entry.label}</strong>
              </button>
            ))}
          </div>
        </div>
        {photoMode ? <>
          <div className="cockpit-console-zone cockpit-photo-controls">
            <span className="cockpit-control-caption">02 / HAQIQIY FOTO <strong>{activePhoto ? (photoIndex % activePhotos.length) + 1 : 0} / {activePhotos.length}</strong></span>
            <div className="cockpit-patterns" role="group" aria-label="Foto tur rasmlari">
              <button type="button" disabled={activePhotos.length < 2} onClick={() => stepPhoto(-1)}>← Oldingi</button>
              <button type="button" disabled={activePhotos.length < 2} onClick={() => stepPhoto(1)}>Keyingi →</button>
            </div>
          </div>
          <div className="cockpit-console-zone cockpit-photo-note">
            <span className="cockpit-control-caption">03 / AVTOCHEXOL STUDIO</span>
            <span>{status === "unavailable" ? "Qurilmada 3D grafik ishlamasa, haqiqiy foto turdan foydalaning." : "Ustaxonamizning haqiqiy ishlarini ichkaridan ko‘ring."}</span>
          </div>
          <Link className="cockpit-reset" href="/foto-albom">Fotoalbom ↗</Link>
        </> : <>
        <div className="cockpit-console-zone cockpit-colors">
          <span className="cockpit-control-caption">02 / MATERIAL RANGI <strong>{color.name}</strong></span>
          <div className="cockpit-swatches" role="group" aria-label="Vizual material rangi">
            {colors.map((entry) => (
              <button key={entry.name} type="button" disabled={status !== "ready"} aria-label={entry.name} title={entry.name} aria-pressed={status === "ready" && color.name === entry.name} onClick={() => chooseColor(entry)}>
                <span style={{ backgroundColor: entry.tone }} />
              </button>
            ))}
          </div>
        </div>
        <div className="cockpit-console-zone">
          <span className="cockpit-control-caption">03 / TIKUV</span>
          <div className="cockpit-patterns" role="group" aria-label="Vizual tikuv shakli">
            <button type="button" disabled={status !== "ready"} aria-pressed={status === "ready" && pattern === "quilt"} onClick={() => choosePattern("quilt")}><span aria-hidden="true" className="pattern-diamond" />Romb</button>
            <button type="button" disabled={status !== "ready"} aria-pressed={status === "ready" && pattern === "smooth"} onClick={() => choosePattern("smooth")}><span aria-hidden="true" className="pattern-smooth" />Silliq</button>
          </div>
        </div>
        <button className="cockpit-reset" type="button" disabled={status !== "ready"} onClick={reset}>↻ Qayta</button>
        </>}
      </div>
      <p className="cockpit-disclaimer" aria-live="polite">
        {status === "ready" ? <>3D konsept · Tasvir faqat vizual namuna. Rang va tikuv materiallari haqiqiy mahsulot yoki narx taklifi emas.</> : <>Foto tur · Bu tasvirlar ustaxonamizning haqiqiy ishlaridan olingan. 3D ko‘rinishda esa rang va tikuvni vizual sinab ko‘rish mumkin.</>} <Link href="/foto-albom">Haqiqiy ishlarimizni ko‘ring ↗</Link>
      </p>
    </div>
  );
}
