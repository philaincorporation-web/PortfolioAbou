"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { scenes } from "@/data/gallery";
import { profile } from "@/data/portfolio";
import Icon from "@/components/Icon";

const N = scenes.length;
const SCENE_VH = 130; // scroll length per scene

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};

export default function Gallery() {
  const track = useRef<HTMLDivElement>(null);
  const bgs = useRef<(HTMLDivElement | null)[]>([]);
  const figs = useRef<(HTMLElement | null)[]>([]);
  const intro = useRef<HTMLDivElement>(null);
  const outro = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const era = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shown = -1;
    let target = 0;
    let raf = 0;
    let lastEra = -1;

    const read = () => {
      const el = track.current;
      if (!el) return;
      const max = el.offsetHeight - window.innerHeight;
      target = clamp(window.scrollY / Math.max(1, max));
    };

    const render = (p: number) => {
      const s = p * (N - 1);
      for (let i = 0; i < N; i++) {
        const d = s - i;
        const bg = bgs.current[i];
        if (bg) {
          // fade in just before its turn, stay until the next scene covers it
          const o = i === 0 ? 1 : d < -0.5 || d > 1.1 ? 0 : d < 0 ? smooth((d + 0.5) / 0.5) : 1;
          const z = reduced ? 1 : 1 + 0.16 * clamp((d + 0.5) / 1.6);
          bg.style.opacity = String(o);
          bg.style.visibility = o > 0 ? "visible" : "hidden";
          bg.style.transform = `scale(${z.toFixed(4)})`;
        }
        const fig = figs.current[i];
        if (fig) {
          const c = d - 0.15; // photo peaks just after the décor settles
          const a = Math.abs(c);
          const o = 1 - smooth((a - 0.22) / 0.26);
          fig.style.opacity = String(o);
          fig.style.visibility = o > 0.001 ? "visible" : "hidden";
          fig.style.setProperty("--y", `${(-c * (reduced ? 20 : 140)).toFixed(1)}px`);
          fig.style.setProperty("--s", (1 - Math.min(a, 0.6) * (reduced ? 0 : 0.1)).toFixed(4));
        }
      }
      if (intro.current) {
        const o = 1 - smooth(s / 0.4);
        intro.current.style.opacity = String(o);
        intro.current.style.visibility = o > 0 ? "visible" : "hidden";
      }
      if (outro.current) {
        const o = smooth((s - (N - 1) + 0.35) / 0.3);
        outro.current.style.opacity = String(o);
        outro.current.style.visibility = o > 0 ? "visible" : "hidden";
        outro.current.style.pointerEvents = o > 0.5 ? "auto" : "none";
      }
      if (counter.current) counter.current.textContent = String(Math.round(p * 100)).padStart(3, "0");
      const e = Math.round(s);
      if (e !== lastEra && era.current) {
        lastEra = e;
        era.current.textContent = scenes[e].era;
      }
      if (bar.current) bar.current.style.transform = `scaleX(${p.toFixed(4)})`;
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const next = reduced ? target : shown < 0 ? target : shown + (target - shown) * 0.1;
      if (Math.abs(next - shown) < 0.00002) return;
      shown = next;
      render(shown);
    };

    // deep link: /galerie#scene-3
    const m = window.location.hash.match(/^#scene-(\d+)$/);
    if (m && track.current) {
      const n = clamp(Number(m[1]), 0, N - 1);
      const max = track.current.offsetHeight - window.innerHeight;
      window.scrollTo(0, (Math.min(n + 0.15, N - 1) / (N - 1)) * max);
    }

    read();
    loop();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, []);

  return (
    <main className="gallery bg-[#0f0b08] text-[#fbf8ee]">
      <div ref={track} style={{ height: `${N * SCENE_VH}vh` }}>
        <div className="sticky top-0 h-svh w-full overflow-hidden">
          {/* décors */}
          {scenes.map((sc, i) => (
            <div
              key={sc.bg}
              ref={(el) => {
                bgs.current[i] = el;
              }}
              className="absolute inset-0 will-change-transform"
              style={{ opacity: i === 0 ? 1 : 0, visibility: i === 0 ? "visible" : "hidden" }}
              aria-hidden
            >
              <Image src={sc.bg} alt="" fill sizes="100vw" priority={i < 2} className="object-cover" />
            </div>
          ))}

          {/* atmosphere */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(15,11,8,0.82)_100%)]" />
          <div className="pointer-events-none absolute inset-0 bg-[#0f0b08]/35" />

          {/* photos + légendes */}
          {scenes.map((sc, i) =>
            sc.photo || sc.kind === "interlude" ? (
              <figure
                key={"f" + i}
                ref={(el) => {
                  figs.current[i] = el;
                }}
                className={`fig absolute inset-0 flex flex-col items-center justify-center gap-8 px-6 md:flex-row md:gap-16 md:px-[8vw] ${
                  sc.side === "left" ? "md:flex-row-reverse" : ""
                }`}
                style={{ opacity: 0, visibility: "hidden" }}
              >
                {sc.photo ? (
                  <>
                    <figcaption className="order-2 max-w-sm text-center md:order-none md:flex-1 md:text-left">
                      <p className="g-label">
                        {sc.numeral}/X — {sc.era}
                      </p>
                      <h2 className="g-title mt-4 text-[clamp(2.4rem,5.5vw,5.5rem)]">{sc.title}</h2>
                      <p className="g-body mt-5 max-w-[30ch] md:mx-0">{sc.text}</p>
                    </figcaption>
                    <div className="frame">
                      <div className="frame-inner">
                        <Image
                          src={sc.photo.src}
                          alt={sc.photo.alt}
                          width={sc.photo.w}
                          height={sc.photo.h}
                          sizes="(max-width: 768px) 80vw, 40vw"
                          className="block h-auto max-h-[46svh] w-auto max-w-[78vw] md:max-h-[64svh] md:max-w-[42vw]"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <h2 className="g-title text-center text-[clamp(2.6rem,7vw,7rem)]">{sc.title}</h2>
                )}
              </figure>
            ) : null,
          )}

          {/* intro */}
          <div ref={intro} className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="flex aspect-[16/9] w-[min(78vw,30rem)] flex-col items-center justify-center border border-[#fbf8ee]/40 bg-[#0f0b08]/70 backdrop-blur-[2px]">
              <p className="g-label">Une excursion dans le temps</p>
              <h1 className="g-title mt-4 text-center text-[clamp(2rem,4.5vw,3.4rem)] leading-[0.95]">
                L&apos;odyssée
                <br />
                d&apos;{profile.firstName}
              </h1>
            </div>
            <p className="g-label mt-10 animate-pulse">Défiler pour entrer</p>
          </div>

          {/* outro */}
          <div
            ref={outro}
            className="absolute inset-0 flex flex-col items-center justify-center gap-8 px-6 text-center"
            style={{ opacity: 0, visibility: "hidden" }}
          >
            <p className="g-label">Fin de l&apos;excursion</p>
            <h2 className="g-title text-[clamp(2.4rem,6vw,6rem)] leading-[0.95]">
              Le voyage
              <br />
              continue.
            </h2>
            <p className="g-body max-w-[34ch]">La suite s&apos;écrit avec vous : un projet, une idée, une rencontre.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/" className="g-btn g-btn-solid">
                Revenir au livre
              </Link>
              <a href={`mailto:${profile.email}`} className="g-btn">
                M&apos;écrire
              </a>
              <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="g-btn">
                Revoir
              </button>
            </div>
            <div className="flex gap-5 text-[#fbf8ee]/70">
              {profile.socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="transition hover:text-[#fbf8ee]"
                >
                  <Icon name={s.icon} className="h-5 w-5" />
                </a>
              ))}
            </div>
          </div>

          {/* HUD */}
          <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-5 md:p-7">
            <Link href="/" className="g-label pointer-events-auto transition hover:text-[#fbf8ee]">
              ← Le livre
            </Link>
            <span className="g-label">
              {profile.name}, {profile.location.split(",")[0]}
            </span>
            <span className="g-label hidden md:inline">Galerie</span>
          </header>
          <footer className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 pb-5 md:pb-7">
            <span ref={counter} className="g-label tabular-nums text-[#fbf8ee]/80">
              000
            </span>
            <span ref={era} className="g-label">
              {scenes[0].era}
            </span>
            <div className="mt-3 h-px w-28 bg-[#fbf8ee]/15">
              <div ref={bar} className="h-px origin-left bg-[#fbf8ee]/70" style={{ transform: "scaleX(0)" }} />
            </div>
          </footer>
        </div>
      </div>
    </main>
  );
}
