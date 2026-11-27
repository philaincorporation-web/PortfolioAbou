import * as THREE from "three";
import { ICONS, type IconName } from "@/data/icons";
import { cv, host, profile, projects, SPREADS, type Project } from "@/data/portfolio";

export const PAPER = "#F3F2EE";
export const INK = "#111111";

type Fonts = { display: string; sans: string; mono: string };

let fontCache: Fonts | null = null;
export function readFonts(): Fonts {
  if (fontCache) return fontCache;
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string, fb: string) => cs.getPropertyValue(name).trim() || fb;
  fontCache = {
    display: v("--font-instrument", "sans-serif"),
    sans: v("--font-inter", "sans-serif"),
    mono: v("--font-jetbrains", "monospace"),
  };
  return fontCache;
}

export type Hit = { x: number; y: number; w: number; h: number; spread?: number; url?: string };

type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number, page: Page) => void;

/** A canvas-backed page texture. */
export class Page {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  hits: Hit[] = [];
  video?: HTMLVideoElement;
  image?: HTMLImageElement;
  playing = false;

  constructor(
    public w: number,
    public h: number,
    private drawFn: DrawFn,
    flip: boolean,
    anisotropy: number,
  ) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext("2d")!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = anisotropy;
    if (flip) {
      // Back faces are seen mirrored: flip horizontally.
      this.texture.wrapS = THREE.RepeatWrapping;
      this.texture.repeat.x = -1;
      this.texture.offset.x = 1;
    }
    this.redraw();
  }

  redraw() {
    this.hits = [];
    this.ctx.save();
    this.drawFn(this.ctx, this.w, this.h, this);
    this.ctx.restore();
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
    if (this.video) {
      this.video.pause();
      this.video.removeAttribute("src");
      this.video.load();
    }
  }
}

// ─── helpers ──────────────────────────────────────────────────

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lh: number,
) {
  const words = text.split(" ");
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}

function paper(ctx: CanvasRenderingContext2D, w: number, h: number, side: "left" | "right") {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  // gutter shading near the spine
  const g =
    side === "right"
      ? ctx.createLinearGradient(0, 0, w * 0.12, 0)
      : ctx.createLinearGradient(w, 0, w * 0.88, 0);
  g.addColorStop(0, "rgba(60,50,40,0.28)");
  g.addColorStop(0.35, "rgba(60,50,40,0.08)");
  g.addColorStop(1, "rgba(60,50,40,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function folio(ctx: CanvasRenderingContext2D, w: number, h: number, side: "left" | "right", n: string) {
  const f = readFonts();
  ctx.fillStyle = "#8b8880";
  ctx.font = `500 18px ${f.mono}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = side === "left" ? "left" : "right";
  ctx.fillText(n, side === "left" ? 80 : w - 80, h - 56);
  ctx.textAlign = side === "left" ? "right" : "left";
  ctx.fillText(profile.name.toUpperCase(), side === "left" ? w - 110 : 110, h - 56);
  ctx.textAlign = "left";
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = "#8b8880") {
  const f = readFonts();
  ctx.fillStyle = color;
  ctx.font = `500 18px ${f.mono}`;
  ctx.fillText(text.toUpperCase(), x, y);
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, family: string, maxW: number) {
  ctx.font = `${weight} ${size}px ${family}`;
  const m = ctx.measureText(text).width;
  if (m > maxW) ctx.font = `${weight} ${Math.floor((size * maxW) / m)}px ${family}`;
}

/** Draw a 24x24 SVG icon path at (x, y) with the given size. */
function drawIcon(ctx: CanvasRenderingContext2D, name: IconName, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(ICONS[name]));
  ctx.restore();
}

const pad = (n: number) => String(n).padStart(2, "0");

function coverFit(
  ctx: CanvasRenderingContext2D,
  src: CanvasImageSource,
  sw: number,
  sh: number,
  w: number,
  h: number,
) {
  const s = Math.max(w / sw, h / sh);
  const dw = sw * s;
  const dh = sh * s;
  ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function art(ctx: CanvasRenderingContext2D, w: number, h: number, p: Project, i: number) {
  const f = readFonts();
  const r = rng(i * 977 + 13);
  const [c1, c2] = p.colors;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, c1);
  g.addColorStop(1, "#0b0b0b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // soft glow
  const gx = w * (0.3 + r() * 0.4);
  const gy = h * (0.3 + r() * 0.4);
  const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, w * 0.55);
  rg.addColorStop(0, c2 + "cc");
  rg.addColorStop(1, c2 + "00");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, w, h);

  // fine grid
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // shapes
  ctx.strokeStyle = c2;
  ctx.lineWidth = 3;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(w * (0.2 + r() * 0.6), h * (0.2 + r() * 0.6), 80 + r() * 260, 0, Math.PI * 2);
    ctx.globalAlpha = 0.25 + r() * 0.35;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = c2;
  ctx.fillRect(w * (0.1 + r() * 0.6), h * (0.15 + r() * 0.5), 220 + r() * 200, 8);

  // big title
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = `600 150px ${f.display}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(p.title, 80, h - 150);
}

// ─── page designs ─────────────────────────────────────────────

function drawCover(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const f = readFonts();
  // grey board with fibre grain
  ctx.fillStyle = "#A9A59C";
  ctx.fillRect(0, 0, w, h);
  const r = rng(7);
  for (let k = 0; k < 16000; k++) {
    ctx.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(60,55,45,0.08)";
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1);
  }
  // black cloth spine wrapping onto the cover
  const sw = 96;
  ctx.fillStyle = "#0e0f10";
  ctx.fillRect(0, 0, sw, h);
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, sw, 1);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(sw, 0, 6, h);

  const ink = "#111315";
  ctx.textBaseline = "alphabetic";
  // logo mark + name
  const lx = sw + 90;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(lx, 128, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#A9A59C";
  ctx.beginPath();
  ctx.moveTo(lx - 6, 136);
  ctx.lineTo(lx + 8, 118);
  ctx.lineTo(lx + 2, 136);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.font = `500 40px ${f.sans}`;
  ctx.fillText(profile.name.toLowerCase(), lx + 30, 142);
  ctx.textAlign = "right";
  ctx.font = `500 18px ${f.mono}`;
  ctx.fillText(`VOL. ${pad(projects.length)}`, w - 110, 134);
  ctx.textAlign = "left";

  // north arrow / compass
  const cx = lx + 10;
  const cy = h - 140;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 44);
  ctx.lineTo(cx, cy + 30);
  ctx.stroke();
  ctx.font = `500 16px ${f.mono}`;
  ctx.fillText("N", cx + 10, cy - 34);

  // architect's title block
  const rows: [string, string][] = [
    ["PROJET", "PROJETS CHOISIS"],
    ["AUTEUR", profile.name.toUpperCase()],
    ["LIEU", profile.location.toUpperCase()],
    ["FEUILLE", `01 / ${pad(projects.length + 4)}`],
  ];
  const tw = 560;
  const rh = 44;
  const tx = w - 110 - tw;
  const ty = h - 110 - rows.length * rh;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(tx, ty, tw, rows.length * rh);
  ctx.lineWidth = 1;
  rows.forEach(([k, v], i) => {
    const y = ty + i * rh;
    if (i) {
      ctx.beginPath();
      ctx.moveTo(tx, y);
      ctx.lineTo(tx + tw, y);
      ctx.stroke();
    }
    ctx.font = `500 15px ${f.mono}`;
    ctx.fillStyle = "#3b3c3c";
    ctx.fillText(k, tx + 14, y + 28);
    ctx.fillStyle = ink;
    ctx.font = `600 17px ${f.mono}`;
    ctx.fillText(v, tx + 160, y + 28);
  });
  ctx.beginPath();
  ctx.moveTo(tx + 146, ty);
  ctx.lineTo(tx + 146, ty + rows.length * rh);
  ctx.stroke();
}

function drawAbout(ctx: CanvasRenderingContext2D, w: number, h: number, page: Page) {
  const f = readFonts();
  paper(ctx, w, h, "left");
  const img = page.image;
  if (img && img.complete && img.naturalWidth) {
    const pw = 280;
    const ph = 360;
    const px = w - 150 - pw;
    const py = 110;
    ctx.save();
    ctx.translate(px, py);
    ctx.beginPath();
    ctx.roundRect(0, 0, pw, ph, 6);
    ctx.clip();
    const s = Math.max(pw / img.naturalWidth, ph / img.naturalHeight);
    ctx.drawImage(img, (pw - img.naturalWidth * s) / 2, (ph - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    ctx.restore();
  }
  ctx.textBaseline = "alphabetic";
  label(ctx, "00 — À propos", 110, 140);
  ctx.fillStyle = INK;
  ctx.font = `600 84px ${f.display}`;
  ctx.fillText("Bonjour, je suis", 110, 270);
  ctx.fillText(profile.firstName + ".", 110, 360);
  ctx.fillStyle = "#3a3936";
  ctx.font = `400 30px ${f.sans}`;
  wrap(ctx, profile.about, 110, 450, w - 150 - 280 - 40 - 110, 44);

  const rows: [string, string][] = [
    ["Basé à", profile.location],
    ["Disciplines", profile.disciplines],
    ["Statut", profile.availability],
  ];
  let y = h - 230;
  for (const [k, v] of rows) {
    ctx.fillStyle = "#d6d3cb";
    ctx.fillRect(110, y - 38, w - 260, 1);
    label(ctx, k, 110, y);
    ctx.fillStyle = INK;
    ctx.font = `500 24px ${f.sans}`;
    ctx.fillText(v, 420, y);
    y += 58;
  }
}

function drawContents(ctx: CanvasRenderingContext2D, w: number, h: number, page: Page) {
  const f = readFonts();
  paper(ctx, w, h, "right");
  ctx.textBaseline = "alphabetic";
  label(ctx, "Sommaire", 150, 140);
  ctx.fillStyle = INK;
  ctx.font = `600 84px ${f.display}`;
  ctx.fillText("Sélection de projets", 150, 250);

  const rows = [
    { n: "→", t: "Parcours", c: "Formation & compétences", y: "", spread: SPREADS.parcours },
    ...projects.map((p, i) => ({ n: pad(i + 1), t: p.title, c: p.client, y: host(p.url), spread: SPREADS.project(i) })),
    { n: "→", t: "Contact", c: profile.email, y: "", spread: SPREADS.contact },
  ];
  const top = 340;
  const rh = Math.min(96, (h - top - 130) / rows.length);
  rows.forEach((row, i) => {
    const y = top + i * rh;
    ctx.fillStyle = "#d6d3cb";
    ctx.fillRect(150, y, w - 260, 1);
    const base = y + rh * 0.64;
    label(ctx, row.n, 150, base);
    ctx.fillStyle = INK;
    ctx.font = `500 ${Math.round(Math.min(42, rh * 0.62))}px ${f.display}`;
    ctx.fillText(row.t, 240, base + 4);
    ctx.fillStyle = "#6f6c65";
    ctx.font = `400 24px ${f.sans}`;
    ctx.fillText(row.c, w * 0.5, base);
    ctx.textAlign = "right";
    label(ctx, row.y, w - 110, base);
    ctx.textAlign = "left";
    page.hits.push({ x: 150, y, w: w - 260, h: rh, spread: row.spread });
  });
  folio(ctx, w, h, "right", "01");
}

function drawProjectText(ctx: CanvasRenderingContext2D, w: number, h: number, i: number, page: Page) {
  const f = readFonts();
  const p = projects[i];
  paper(ctx, w, h, "left");
  ctx.textBaseline = "alphabetic";
  label(ctx, `Cas ${pad(i + 1)} / ${pad(projects.length)}`, 110, 140);
  ctx.textAlign = "right";
  label(ctx, p.year ?? "", w - 150, 140);
  ctx.textAlign = "left";

  ctx.fillStyle = INK;
  fitFont(ctx, p.title, 600, 120, f.display, w - 280);
  ctx.fillText(p.title, 104, 270);

  const meta: [string, string][] = [
    ["Client", p.client],
    ["Rôle", p.role],
  ];
  let x = 110;
  for (const [k, v] of meta) {
    label(ctx, k, x, 345);
    ctx.fillStyle = INK;
    ctx.font = `500 26px ${f.sans}`;
    ctx.fillText(v, x, 385);
    x += 460;
  }
  ctx.fillStyle = "#d6d3cb";
  ctx.fillRect(110, 420, w - 260, 1);

  ctx.fillStyle = "#3a3936";
  ctx.font = `400 28px ${f.sans}`;
  wrap(ctx, p.description, 110, 480, w * 0.72, 42);

  // link to the live site
  const linkY = 720;
  ctx.fillStyle = INK;
  ctx.font = `600 32px ${f.display}`;
  const linkText = `Visiter le site ↗`;
  const lw = ctx.measureText(linkText).width;
  ctx.fillText(linkText, 110, linkY);
  ctx.fillRect(110, linkY + 10, lw, 2.5);
  label(ctx, host(p.url), 110 + lw + 28, linkY - 4);
  page.hits.push({ x: 90, y: linkY - 45, w: lw + 60, h: 70, url: p.url });

  // tags
  let tx = 110;
  const ty = h - 110;
  ctx.font = `500 18px ${f.mono}`;
  for (const t of p.tags) {
    const tw = ctx.measureText(t.toUpperCase()).width + 36;
    ctx.strokeStyle = "#bdbab2";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(tx, ty - 30, tw, 44, 22);
    ctx.stroke();
    ctx.fillStyle = "#3a3936";
    ctx.fillText(t.toUpperCase(), tx + 18, ty);
    tx += tw + 12;
  }
  folio(ctx, w, h, "left", pad(i * 2 + 4));
}

function drawProjectMedia(ctx: CanvasRenderingContext2D, w: number, h: number, i: number, page: Page) {
  const f = readFonts();
  const p = projects[i];
  const v = page.video;
  if (v && v.readyState >= 2 && v.videoWidth) {
    coverFit(ctx, v, v.videoWidth, v.videoHeight, w, h);
  } else if (page.image && page.image.complete && page.image.naturalWidth) {
    coverFit(ctx, page.image, page.image.naturalWidth, page.image.naturalHeight, w, h);
  } else {
    art(ctx, w, h, p, i);
  }
  // spine shadow + caption
  const g = ctx.createLinearGradient(0, 0, w * 0.1, 0);
  g.addColorStop(0, "rgba(0,0,0,0.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const b = ctx.createLinearGradient(0, h - 160, 0, h);
  b.addColorStop(0, "rgba(0,0,0,0)");
  b.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = b;
  ctx.fillRect(0, h - 160, w, 160);
  ctx.font = `500 18px ${f.mono}`;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`${pad(i + 1)} — ${p.title.toUpperCase()}`, 110, h - 56);
  ctx.textAlign = "right";
  ctx.fillText(
    p.video ? (page.playing ? "● LECTURE" : "▶ SURVOLER POUR LIRE") : host(p.url).toUpperCase(),
    w - 80,
    h - 56,
  );
  ctx.textAlign = "left";
}

function drawContact(ctx: CanvasRenderingContext2D, w: number, h: number, page: Page) {
  const f = readFonts();
  paper(ctx, w, h, "left");
  ctx.textBaseline = "alphabetic";
  label(ctx, "Contact", 110, 140);
  ctx.fillStyle = INK;
  ctx.font = `600 110px ${f.display}`;
  ctx.fillText("Travaillons", 104, 300);
  ctx.fillText("ensemble.", 104, 410);
  ctx.fillStyle = "#3a3936";
  ctx.font = `400 30px ${f.sans}`;
  ctx.fillText("Un projet, une idée, une question ? Écris-moi.", 110, 500);

  // email
  drawIcon(ctx, "email", 110, 574, 40, INK);
  ctx.fillStyle = INK;
  ctx.font = `500 44px ${f.display}`;
  ctx.fillText(profile.email, 170, 610);
  const ew = ctx.measureText(profile.email).width;
  ctx.fillRect(170, 626, ew, 3);
  page.hits.push({ x: 90, y: 560, w: ew + 100, h: 90, url: `mailto:${profile.email}` });

  // phone
  drawIcon(ctx, "phone", 114, 672, 32, INK);
  ctx.fillStyle = INK;
  ctx.font = `500 30px ${f.display}`;
  ctx.fillText(profile.phone, 170, 700);
  const phw = ctx.measureText(profile.phone).width;
  label(ctx, "Téléphone / WhatsApp", 170 + phw + 28, 696);
  page.hits.push({ x: 90, y: 660, w: phw + 100, h: 60, url: `tel:${profile.phone.replace(/\s/g, "")}` });

  // social networks: logo tile + name
  let x = 110;
  const sy = h - 170;
  for (const s of profile.socials) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(x, sy, 56, 56, 12);
    ctx.fill();
    drawIcon(ctx, s.icon, x + 14, sy + 14, 28, PAPER);
    ctx.font = `600 24px ${f.display}`;
    ctx.fillStyle = INK;
    const t = s.label + " ↗";
    ctx.fillText(t, x + 72, sy + 37);
    const tw = ctx.measureText(t).width;
    page.hits.push({ x: x - 10, y: sy - 10, w: tw + 92, h: 76, url: s.href });
    x += tw + 120;
  }
  folio(ctx, w, h, "left", pad(projects.length * 2 + 4));
}

function drawColophon(ctx: CanvasRenderingContext2D, w: number, h: number, page: Page) {
  const f = readFonts();
  paper(ctx, w, h, "right");
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = INK;
  ctx.font = `600 64px ${f.display}`;
  ctx.fillText("Fin.", w / 2, h / 2 - 60);
  label(ctx, `Merci de votre visite — © ${new Date().getFullYear()} ${profile.name}`, w / 2, h / 2);

  // gallery invitation
  const t = "Entrer dans la galerie →";
  ctx.font = `600 36px ${f.display}`;
  const tw = ctx.measureText(t).width;
  ctx.fillText(t, w / 2, h / 2 + 130);
  ctx.fillRect(w / 2 - tw / 2, h / 2 + 142, tw, 2.5);
  label(ctx, "Une excursion dans le temps", w / 2, h / 2 + 190);
  page.hits.push({ x: w / 2 - tw / 2 - 30, y: h / 2 + 80, w: tw + 60, h: 130, url: "/galerie" });
  ctx.textAlign = "left";
}

function drawParcoursLeft(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const f = readFonts();
  paper(ctx, w, h, "left");
  ctx.textBaseline = "alphabetic";
  label(ctx, "02 — Parcours", 110, 140);
  ctx.fillStyle = INK;
  ctx.font = `600 96px ${f.display}`;
  ctx.fillText("Formation", 104, 250);
  const top = 320;
  const rh = (h - top - 110) / cv.education.length;
  cv.education.forEach((e, i) => {
    const y = top + i * rh;
    ctx.fillStyle = "#d6d3cb";
    ctx.fillRect(110, y, w - 260, 1);
    label(ctx, e.years, 110, y + 48);
    ctx.fillStyle = INK;
    ctx.font = `600 32px ${f.display}`;
    ctx.fillText(e.school, 330, y + 50);
    ctx.fillStyle = "#5a5852";
    ctx.font = `400 24px ${f.sans}`;
    ctx.fillText(e.detail, 330, y + 88);
  });
  folio(ctx, w, h, "left", "02");
}

function drawParcoursRight(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const f = readFonts();
  paper(ctx, w, h, "right");
  ctx.textBaseline = "alphabetic";

  // award, highlighted
  label(ctx, "Distinction", 150, 140);
  ctx.fillStyle = INK;
  ctx.font = `600 96px ${f.display}`;
  ctx.fillText(cv.award.title, 146, 250);
  ctx.font = `500 34px ${f.display}`;
  ctx.fillText(cv.award.detail, 150, 305);
  ctx.fillStyle = "#d6d3cb";
  ctx.fillRect(150, 350, w - 260, 1);

  // skills
  label(ctx, "Compétences", 150, 410);
  ctx.fillStyle = INK;
  ctx.font = `400 26px ${f.sans}`;
  cv.skills.forEach((s, i) => ctx.fillText("— " + s, 150, 460 + i * 42));

  // languages + interests (right column)
  const cx = w * 0.58;
  label(ctx, "Langues", cx, 410);
  ctx.fillStyle = INK;
  ctx.font = `400 26px ${f.sans}`;
  cv.languages.forEach((s, i) => ctx.fillText(s, cx, 460 + i * 42));
  label(ctx, "Centres d'intérêt", cx, 600);
  ctx.fillStyle = INK;
  ctx.font = `400 26px ${f.sans}`;
  ctx.fillText(cv.interests.join(" · "), cx, 650);
  folio(ctx, w, h, "right", "03");
}

function drawCard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const f = readFonts();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = INK;
  ctx.textBaseline = "alphabetic";
  fitFont(ctx, profile.name, 600, 64, f.display, w - 96);
  ctx.fillText(profile.name, 48, 110);
  ctx.font = `500 22px ${f.mono}`;
  ctx.fillStyle = "#6f6c65";
  ctx.fillText(profile.role.toUpperCase(), 50, 150);
  ctx.fillStyle = INK;
  ctx.fillText(profile.email, 50, h - 50);
}

// ─── assembly ─────────────────────────────────────────────────

export const PW = 1440;
export const PH = 900;

export type PageSet = {
  /** leaf i front face texture (leaf 0 = cover) */
  fronts: Page[];
  /** leaf i back face texture */
  backs: Page[];
  final: Page;
  card: Page;
  all: Page[];
};

/**
 * Leaves: 0 = cover, then paper leaves (see SPREADS in data/portfolio.ts).
 * Spread c shows back(c-1) on the left and front(c) (or final) on the right.
 */
export function createPages(anisotropy: number, coverAspect: number): PageSet {
  const n = projects.length;
  const mk = (fn: DrawFn, flip: boolean, w = PW, h = PH) => new Page(w, h, fn, flip, anisotropy);
  const CW = PW;
  const CH = Math.round(PW / coverAspect);

  const fronts: Page[] = [mk(drawCover, false, CW, CH), mk(drawContents, false), mk(drawParcoursRight, false)];
  const about = mk(drawAbout, true, CW, CH);
  const backs: Page[] = [about, mk(drawParcoursLeft, true)];
  if (profile.photo) {
    const img = new Image();
    img.onload = () => about.redraw();
    img.src = profile.photo;
    about.image = img;
  }
  for (let i = 0; i < n; i++) {
    backs.push(mk((c, w, h, pg) => drawProjectText(c, w, h, i, pg), true));
    const media = mk((c, w, h, pg) => drawProjectMedia(c, w, h, i, pg), false);
    const p = projects[i];
    if (p.video) {
      const v = document.createElement("video");
      v.src = p.video;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = "auto";
      v.addEventListener("loadeddata", () => media.redraw());
      media.video = v;
    } else if (p.image) {
      const img = new Image();
      img.onload = () => media.redraw();
      img.src = p.image;
      media.image = img;
    }
    fronts.push(media);
  }
  backs.push(mk(drawContact, true));
  const final = mk(drawColophon, false);
  const card = mk(drawCard, false, 880, 544);
  return { fronts, backs, final, card, all: [...fronts, ...backs, final, card] };
}
