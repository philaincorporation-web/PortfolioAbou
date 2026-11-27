"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { SceneAPI } from "@/lib/scene";
import ReadingSheet from "@/components/ReadingSheet";
import { profile, projects, SPREADS } from "@/data/portfolio";

const LAST = SPREADS.contact;

function spreadLabel(n: number) {
  if (n === 0) return "Couverture";
  if (n === SPREADS.about) return "À propos — Sommaire";
  if (n === SPREADS.parcours) return "Parcours";
  if (n === LAST) return "Contact";
  const i = n - SPREADS.project(0);
  return `${String(i + 1).padStart(2, "0")} — ${projects[i].title}`;
}

export default function Portfolio() {
  const mount = useRef<HTMLDivElement>(null);
  const api = useRef<SceneAPI | null>(null);
  const [spread, setSpread] = useState(0);
  const [ready, setReady] = useState(false);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let instance: SceneAPI | null = null;
    import("@/lib/scene").then(({ createScene }) => {
      if (cancelled || !mount.current) return;
      instance = createScene(mount.current, {
        onSpreadChange: setSpread,
        onReady: () => setReady(true),
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      });
      api.current = instance;
      const deep = Number(new URLSearchParams(window.location.search).get("page"));
      if (deep > 0) setTimeout(() => instance?.goTo(deep), 400);
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") api.current?.next();
      else if (e.key === "ArrowLeft") api.current?.prev();
      else if (e.key === "Escape") {
        setReading((r) => {
          if (!r) api.current?.goTo(0);
          return false;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKey);
      instance?.dispose();
      api.current = null;
    };
  }, []);

  // the reading sheet covers the scene: pause 3D rendering meanwhile
  useEffect(() => {
    api.current?.setPaused(reading);
  }, [reading]);

  const open = spread > 0;
  const go = (n: number) => api.current?.goTo(n);

  return (
    <main className="fixed inset-0 overflow-hidden bg-black text-[#F3F2EE] select-none">
      <div ref={mount} className="absolute inset-0" aria-hidden />

      {/* vignette */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_55%_45%,transparent_35%,rgba(0,0,0,0.75)_100%)]" />

      {/* nav */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-6 md:p-8">
        <button
          onClick={() => go(0)}
          className="pointer-events-auto font-display text-xl font-semibold tracking-tight"
        >
          {profile.firstName}
          <sup className="ml-0.5 font-mono text-[10px] font-normal text-white/50">®</sup>
        </button>
        <p className="hidden font-mono text-[11px] uppercase tracking-[0.14em] text-white/45 md:block">
          {profile.role} — {profile.location}
        </p>
        <nav className="pointer-events-auto flex gap-5 font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">
          <button className="transition hover:text-white" onClick={() => go(SPREADS.about)}>
            Projets
          </button>
          <button className="hidden transition hover:text-white sm:inline" onClick={() => go(SPREADS.parcours)}>
            Parcours
          </button>
          <Link className="text-[#ffd29a]/80 transition hover:text-[#ffd29a]" href="/galerie">
            Galerie
          </Link>
          <button className="transition hover:text-white" onClick={() => go(LAST)}>
            Contact
          </button>
        </nav>
      </header>

      {/* hero headline — steps aside when the book opens */}
      <section
        className={`pointer-events-none absolute left-6 top-24 max-w-[22rem] transition-all duration-700 ease-out md:left-8 md:top-auto md:bottom-[16%] md:max-w-xl ${
          open ? "-translate-x-10 opacity-0 blur-sm" : "translate-x-0 opacity-100"
        }`}
      >
        <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.14em] text-white/45">
          Portfolio · {projects.length} projets choisis
        </p>
        <h1 className="font-display text-4xl font-semibold leading-[1.02] tracking-[-0.03em] md:text-6xl">
          {profile.headline}
        </h1>
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.14em] text-[#ffd29a]/80">
          Cliquez sur le livre pour l&apos;ouvrir →
        </p>
      </section>

      {/* bottom bar */}
      <footer className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 font-mono text-[11px] uppercase tracking-[0.14em] text-white/50 md:p-8">
        <span className="min-w-0 truncate">{spreadLabel(spread)}</span>
        <div
          className={`pointer-events-auto flex items-center gap-4 transition-opacity duration-500 ${
            open ? "opacity-100" : "opacity-0"
          }`}
        >
          <button aria-label="Page précédente" className="hover:text-white" onClick={() => api.current?.prev()}>
            ←
          </button>
          <span className="tabular-nums text-white/80">
            {String(spread).padStart(2, "0")} / {String(LAST).padStart(2, "0")}
          </span>
          <button aria-label="Page suivante" className="hover:text-white" onClick={() => api.current?.next()}>
            →
          </button>
        </div>
        <span className="hidden md:block">← → tourner · Échap fermer</span>
      </footer>

      {/* real links on the contact spread */}
      <div
        className={`absolute inset-x-0 bottom-16 hidden justify-center gap-3 transition-all duration-500 md:bottom-20 md:flex ${
          spread === LAST ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"
        }`}
      >
        <a
          href={`mailto:${profile.email}`}
          className="rounded-full bg-[#F3F2EE] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-black transition hover:bg-white"
        >
          Écrire un email
        </a>
        {profile.socials.map((s) => (
          <a
            key={s.label}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-white/20 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white/70 transition hover:border-white/50 hover:text-white"
          >
            {s.label}
          </a>
        ))}
      </div>

      {/* live-site link on each project spread */}
      {projects.map((p, i) => (
        <div
          key={p.url}
          className={`pointer-events-none absolute inset-x-0 bottom-16 flex justify-end px-6 transition-all duration-500 md:bottom-20 md:justify-center ${
            spread === SPREADS.project(i) ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"
          }`}
        >
          <a
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={spread === SPREADS.project(i) ? 0 : -1}
            className={`rounded-full bg-[#F3F2EE] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-black transition hover:bg-white ${
              spread === SPREADS.project(i) ? "pointer-events-auto" : ""
            }`}
          >
            Visiter<span className="hidden sm:inline"> {p.title}</span> ↗
          </a>
        </div>
      ))}

      {/* phones: readable version of the current spread */}
      <button
        onClick={() => setReading(true)}
        className={`absolute bottom-16 left-6 z-10 rounded-full border border-white/25 bg-black/40 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white/85 backdrop-blur transition-opacity duration-500 md:hidden ${
          open && !reading ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        Lire ↑
      </button>
      <ReadingSheet
        spread={spread}
        open={reading && open}
        onClose={() => setReading(false)}
        onGo={(n) => {
          setReading(false);
          go(n);
        }}
      />

      {/* accessible content for screen readers / SEO */}
      <div className="sr-only">
        <h2>Projets</h2>
        <ul>
          {projects.map((p) => (
            <li key={p.title}>
              <a href={p.url}>{p.title}</a> — {p.client}. {p.description}
            </li>
          ))}
        </ul>
        <p>
          Contact : <a href={`mailto:${profile.email}`}>{profile.email}</a>
        </p>
      </div>

      {/* loader */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-black transition-opacity duration-1000 ${
          ready ? "opacity-0" : "opacity-100"
        }`}
      >
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/40">Allumage de la lampe…</span>
      </div>
    </main>
  );
}
