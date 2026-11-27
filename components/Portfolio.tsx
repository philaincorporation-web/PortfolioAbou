"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { SceneAPI } from "@/lib/scene";
import ReadingSheet from "@/components/ReadingSheet";
import Icon from "@/components/Icon";
import TextMotion from "@/components/TextMotion";
import { PwaInstall } from "@/components/Pwa";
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
    <main
      className={`fixed inset-0 overflow-hidden bg-[#D5D6D3] select-none transition-colors duration-700 ${
        open ? "text-[#F3F2EE] [--ui:#F3F2EE]" : "text-[#111315] [--ui:#111315]"
      }`}
    >
      <div ref={mount} className="absolute inset-0" aria-hidden />

      {/* nav */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-4 p-6 md:px-14 md:py-8">
        <button
          onClick={() => go(0)}
          className={`pointer-events-auto flex items-center gap-2 rounded-md font-sans text-xl font-medium tracking-tight transition-colors duration-700 md:text-2xl ${
            open ? "-mx-3 -my-1.5 bg-[#26333A]/85 px-3 py-1.5 backdrop-blur" : ""
          }`}
        >
          <span className="relative grid h-6 w-6 place-items-center rounded-full bg-[var(--ui)] transition-colors duration-700" aria-hidden>
            <span className={`h-2.5 w-1 -rotate-[35deg] rounded-full ${open ? "bg-[#26333A]" : "bg-[#D5D6D3]"}`} />
          </span>
          {profile.firstName.toLowerCase()}
        </button>
        <nav className="pointer-events-auto flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ui)]/60">
          <button className="hidden transition hover:text-[var(--ui)] sm:inline" onClick={() => go(SPREADS.about)}>
            Projets
          </button>
          <button className="hidden transition hover:text-[var(--ui)] md:inline" onClick={() => go(SPREADS.parcours)}>
            Parcours
          </button>
          <Link className="text-[#E2472B] transition hover:text-[var(--ui)]" href="/galerie">
            Galerie
          </Link>
          <button
            onClick={() => go(LAST)}
            className="rounded-md bg-[#111315] px-4 py-2.5 font-sans text-sm normal-case tracking-normal text-[#F3F2EE] transition hover:bg-black md:px-6 md:py-3 md:text-base"
          >
            Me contacter
          </button>
        </nav>
      </header>

      {/* hero headline — steps aside when the book opens */}
      <section
        className={`pointer-events-none absolute left-6 top-24 max-w-[22rem] transition-all duration-700 ease-out md:left-14 md:top-[22%] md:max-w-2xl ${
          open ? "-translate-x-10 opacity-0 blur-sm" : "translate-x-0 opacity-100"
        }`}
      >
        <TextMotion
          as="h1"
          text={profile.headline}
          replayKey={open}
          start={ready}
          className="font-display text-4xl font-medium leading-none tracking-[-0.03em] md:text-[4.6rem]"
        />
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ui)]/55 md:text-xs">
          <span className="md:hidden">Touchez le livre pour l&apos;ouvrir</span>
          <span className="hidden md:inline">Cliquez une page pour la tourner / survolez pour la voir bouger</span>
        </p>
      </section>

      {/* bottom bar */}
      <footer className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ui)]/55 md:px-14 md:py-8">
        <span className="min-w-0 truncate">{spreadLabel(spread)}</span>
        <div
          className={`pointer-events-auto flex items-center gap-4 transition-opacity duration-500 ${
            open ? "opacity-100" : "opacity-0"
          }`}
        >
          <button aria-label="Page précédente" className="hover:text-[var(--ui)]" onClick={() => api.current?.prev()}>
            ←
          </button>
          <span className="tabular-nums text-[var(--ui)]/85">
            {String(spread).padStart(2, "0")} / {String(LAST).padStart(2, "0")}
          </span>
          <button aria-label="Page suivante" className="hover:text-[var(--ui)]" onClick={() => api.current?.next()}>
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
          className="flex items-center gap-2 rounded-md bg-[#F3F2EE] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111315] transition hover:bg-white"
        >
          <Icon name="email" />
          Écrire un email
        </a>
        {profile.socials.map((s) => (
          <a
            key={s.label}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-md border border-[#F3F2EE]/30 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#F3F2EE]/80 transition hover:border-[#F3F2EE] hover:text-[#F3F2EE]"
          >
            <Icon name={s.icon} />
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
            className={`rounded-md bg-[#F3F2EE] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111315] transition hover:bg-white ${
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
        className={`absolute bottom-16 left-6 z-10 rounded-md border border-[#111315]/25 bg-[#D5D6D3]/70 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111315] backdrop-blur transition-opacity duration-500 md:hidden ${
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

      {/* PWA: install button (closed book only) */}
      <PwaInstall visible={ready && !open} />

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
        className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-[#D5D6D3] transition-opacity duration-1000 ${
          ready ? "opacity-0" : "opacity-100"
        }`}
      >
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#111315]/45">Préparation de la table…</span>
      </div>
    </main>
  );
}
