"use client";

import Image from "next/image";
import Link from "next/link";
import { cv, host, profile, projects, SPREADS } from "@/data/portfolio";
import Icon from "@/components/Icon";

type Props = {
  spread: number;
  open: boolean;
  onClose: () => void;
  onGo: (n: number) => void;
};

const label = "font-mono text-[10px] uppercase tracking-[0.14em] text-black/45";

/** Readable HTML version of the current book spread (used on phones). */
export default function ReadingSheet({ spread, open, onClose, onGo }: Props) {
  const projectIndex = spread - SPREADS.project(0);
  const project = projectIndex >= 0 && projectIndex < projects.length ? projects[projectIndex] : null;

  return (
    <>
      <div
        onClick={onClose}
        className={`absolute inset-0 z-20 bg-black/50 transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Lecture de la page"
        className={`absolute inset-x-0 bottom-0 z-30 max-h-[80svh] overflow-y-auto rounded-t-2xl bg-[#F3F2EE] px-6 pb-10 pt-4 text-[#111] shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="sticky top-0 -mx-6 mb-4 flex items-center justify-between bg-[#F3F2EE] px-6 pb-2 pt-1">
          <span className="mx-auto h-1 w-10 rounded-full bg-black/15" />
          <button onClick={onClose} className={`${label} absolute right-6 top-0 text-black/70`}>
            Fermer ✕
          </button>
        </div>

        {spread === SPREADS.about && (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <Image
                src={profile.photo}
                alt={profile.name}
                width={96}
                height={128}
                className="h-32 w-24 rounded object-cover"
              />
              <div>
                <p className={label}>À propos</p>
                <h2 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight">
                  Bonjour, je suis {profile.firstName}.
                </h2>
              </div>
            </div>
            <p className="text-[15px] leading-relaxed text-black/75">{profile.about}</p>
            <dl className="divide-y divide-black/10 border-y border-black/10 text-sm">
              {[
                ["Basé à", profile.location],
                ["Disciplines", profile.disciplines],
                ["Statut", profile.availability],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-4 py-2.5">
                  <dt className={`${label} w-24 shrink-0 pt-0.5`}>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <div>
              <p className={label}>Sommaire</p>
              <ul className="mt-2 divide-y divide-black/10">
                <li>
                  <button onClick={() => onGo(SPREADS.parcours)} className="w-full py-3 text-left font-display text-lg">
                    → Parcours
                  </button>
                </li>
                {projects.map((p, i) => (
                  <li key={p.url}>
                    <button
                      onClick={() => onGo(SPREADS.project(i))}
                      className="flex w-full items-baseline gap-3 py-3 text-left"
                    >
                      <span className={label}>{String(i + 1).padStart(2, "0")}</span>
                      <span className="font-display text-lg">{p.title}</span>
                      <span className="ml-auto text-xs text-black/50">{p.client}</span>
                    </button>
                  </li>
                ))}
                <li>
                  <button onClick={() => onGo(SPREADS.contact)} className="w-full py-3 text-left font-display text-lg">
                    → Contact
                  </button>
                </li>
              </ul>
            </div>
          </div>
        )}

        {spread === SPREADS.parcours && (
          <div className="space-y-7">
            <div>
              <p className={label}>Distinction</p>
              <p className="mt-2 font-display text-3xl font-semibold">{cv.award.title}</p>
              <p className="font-display text-lg">{cv.award.detail}</p>
            </div>
            <div>
              <p className={label}>Formation</p>
              <ul className="mt-2 divide-y divide-black/10">
                {cv.education.map((e) => (
                  <li key={e.years} className="py-3">
                    <p className={label}>{e.years}</p>
                    <p className="font-display text-lg font-semibold">{e.school}</p>
                    <p className="text-sm text-black/65">{e.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className={label}>Compétences</p>
              <ul className="mt-2 space-y-1 text-[15px]">
                {cv.skills.map((s) => (
                  <li key={s}>— {s}</li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-2 gap-4 text-[15px]">
              <div>
                <p className={label}>Langues</p>
                {cv.languages.map((l) => (
                  <p key={l} className="mt-1">
                    {l}
                  </p>
                ))}
              </div>
              <div>
                <p className={label}>Intérêts</p>
                <p className="mt-1">{cv.interests.join(" · ")}</p>
              </div>
            </div>
          </div>
        )}

        {project && (
          <div className="space-y-5">
            <p className={label}>
              Cas {String(projectIndex + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
            </p>
            <h2 className="font-display text-4xl font-semibold leading-none tracking-tight">{project.title}</h2>
            {project.image && (
              <Image
                src={project.image}
                alt={`Capture du site ${project.title}`}
                width={1440}
                height={900}
                sizes="100vw"
                className="w-full rounded-md"
              />
            )}
            <div className="flex gap-8 text-sm">
              <div>
                <p className={label}>Secteur</p>
                <p className="mt-1">{project.client}</p>
              </div>
              <div>
                <p className={label}>Rôle</p>
                <p className="mt-1">{project.role}</p>
              </div>
            </div>
            <p className="text-[15px] leading-relaxed text-black/75">{project.description}</p>
            <div className="flex flex-wrap gap-2">
              {project.tags.map((t) => (
                <span key={t} className="rounded-full border border-black/20 px-3 py-1 font-mono text-[10px] uppercase">
                  {t}
                </span>
              ))}
            </div>
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-full bg-[#111] px-5 py-3 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-[#F3F2EE]"
            >
              Visiter {host(project.url)} ↗
            </a>
          </div>
        )}

        {spread === SPREADS.contact && (
          <div className="space-y-5">
            <p className={label}>Contact</p>
            <h2 className="font-display text-4xl font-semibold leading-none tracking-tight">Travaillons ensemble.</h2>
            <p className="text-[15px] text-black/70">Un projet, une idée, une question ? Écris-moi.</p>
            <a href={`mailto:${profile.email}`} className="flex items-center gap-3 font-display text-xl underline underline-offset-4">
              <Icon name="email" className="h-5 w-5 shrink-0" />
              {profile.email}
            </a>
            <a href={`tel:${profile.phone.replace(/\s/g, "")}`} className="flex items-center gap-3 font-display text-lg">
              <Icon name="phone" className="h-5 w-5 shrink-0" />
              {profile.phone}
            </a>
            <div className="flex flex-wrap gap-2">
              {profile.socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-full border border-black/20 px-4 py-2 font-mono text-[11px] uppercase"
                >
                  <Icon name={s.icon} />
                  {s.label} ↗
                </a>
              ))}
            </div>
            <Link
              href="/galerie"
              className="block rounded-full bg-[#111] px-5 py-3 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-[#F3F2EE]"
            >
              Entrer dans la galerie →
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
