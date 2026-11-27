import * as THREE from "three";

// « Skylit » drafting-table props, all modelled in code.
export const SKY = {
  bg: "#D5D6D3",
  ink: "#111315",
  slate: "#26333A",
  board: "#A9A59C",
  accent: "#E2472B",
};

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, n: number, light: string, dark: string, seed = 3) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = r() > 0.5 ? light : dark;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

/** Pale matte desk. */
export function makeDesk() {
  const tex = canvasTexture(1024, 1024, (ctx) => {
    ctx.fillStyle = SKY.bg;
    ctx.fillRect(0, 0, 1024, 1024);
    grain(ctx, 1024, 1024, 26000, "rgba(255,255,255,0.18)", "rgba(0,0,0,0.05)");
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 16),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
  );
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  return desk;
}

/** Slate self-healing cutting mat with grid, diagonals and rulers. */
export const MAT = { w: 4.4, d: 3.1, h: 0.01 };
export function makeMat(label: string) {
  const W = 2048;
  const H = Math.round((W * MAT.d) / MAT.w);
  const tex = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = SKY.slate;
    ctx.fillRect(0, 0, W, H);
    grain(ctx, W, H, 30000, "rgba(255,255,255,0.025)", "rgba(0,0,0,0.06)", 11);
    const m = 70; // margin for rulers
    const step = (W - m * 2) / 60; // 60 cm wide
    ctx.lineWidth = 1;
    for (let i = 0, x = m; x <= W - m + 1; i++, x += step) {
      ctx.strokeStyle = i % 5 === 0 ? "rgba(220,235,240,0.32)" : "rgba(220,235,240,0.12)";
      ctx.beginPath();
      ctx.moveTo(x, m);
      ctx.lineTo(x, H - m * 0.4);
      ctx.stroke();
    }
    for (let i = 0, y = m; y <= H - m * 0.4; i++, y += step) {
      ctx.strokeStyle = i % 5 === 0 ? "rgba(220,235,240,0.32)" : "rgba(220,235,240,0.12)";
      ctx.beginPath();
      ctx.moveTo(m, y);
      ctx.lineTo(W - m, y);
      ctx.stroke();
    }
    // 45° guides
    ctx.strokeStyle = "rgba(220,235,240,0.16)";
    ctx.beginPath();
    ctx.moveTo(m, m);
    ctx.lineTo(m + (H - m * 1.4), H - m * 0.4);
    ctx.moveTo(W - m, m);
    ctx.lineTo(W - m - (H - m * 1.4), H - m * 0.4);
    ctx.stroke();
    // ruler numbers
    ctx.fillStyle = "rgba(220,235,240,0.55)";
    ctx.font = "500 20px monospace";
    ctx.textAlign = "center";
    for (let i = 25; i < 60; i += 5) ctx.fillText(String(i), m + i * step, m - 16);
    ctx.textAlign = "right";
    for (let i = 5, y = m + 5 * step; y < H - m; i += 5, y += 5 * step) ctx.fillText(String(i), m - 14, y + 7);
    ctx.textAlign = "left";
    ctx.font = "600 22px monospace";
    ctx.fillText(label, m + 10, 40);
  });
  tex.anisotropy = 8;

  // rounded-corner slab
  const shape = new THREE.Shape();
  const w = MAT.w / 2;
  const d = MAT.d / 2;
  const r = 0.07;
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: MAT.h, bevelEnabled: false, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2); // extrude upwards, shape in XZ
  // planar UVs from x/z so the texture maps across the top
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + w) / MAT.w;
    uv[i * 2 + 1] = 1 - (pos.getZ(i) + d) / MAT.d;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  const mat = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82 }),
  );
  mat.receiveShadow = true;
  return mat;
}

/** Architectural study model on a cork board, with one red block. */
export function makeStudyModel() {
  const g = new THREE.Group();
  const cork = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.035, 0.72),
    new THREE.MeshStandardMaterial({ color: "#b8895a", roughness: 0.95 }),
  );
  cork.position.y = 0.0175;
  const foam = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.015, 0.62),
    new THREE.MeshStandardMaterial({ color: "#efefeb", roughness: 0.9 }),
  );
  foam.position.y = 0.035 + 0.0075;
  g.add(cork, foam);
  const white = new THREE.MeshStandardMaterial({ color: "#f2f2ee", roughness: 0.85 });
  const red = new THREE.MeshStandardMaterial({ color: SKY.accent, roughness: 0.7 });
  const blocks: [number, number, number, number, number, THREE.Material][] = [
    // x, z, w, d, h
    [-0.2, -0.04, 0.16, 0.22, 0.16, red],
    [0.05, -0.1, 0.22, 0.14, 0.11, white],
    [0.14, 0.08, 0.12, 0.2, 0.22, white],
    [-0.05, 0.16, 0.26, 0.08, 0.05, white],
    [0.26, -0.18, 0.12, 0.1, 0.07, white],
  ];
  for (const [x, z, w, d, h, m] of blocks) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, 0.05 + h / 2, z);
    b.castShadow = b.receiveShadow = true;
    g.add(b);
  }
  // map pins
  const pinMat = new THREE.MeshStandardMaterial({ color: "#f7f7f4", roughness: 0.35 });
  const pinGeo = new THREE.SphereGeometry(0.018, 12, 10);
  const needle = new THREE.CylinderGeometry(0.003, 0.003, 0.04, 6);
  [
    [-0.38, -0.25],
    [0.38, -0.26],
    [-0.36, 0.26],
    [0.37, 0.24],
    [-0.3, 0.05],
  ].forEach(([x, z]) => {
    const p = new THREE.Mesh(pinGeo, pinMat);
    p.position.set(x, 0.09, z);
    const n = new THREE.Mesh(needle, pinMat);
    n.position.set(x, 0.065, z);
    p.castShadow = true;
    g.add(p, n);
  });
  cork.castShadow = cork.receiveShadow = true;
  foam.receiveShadow = true;
  return g;
}

/** Black clutch pencil with metal tip and red end. */
export function makeClutchPencil() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.62, 16),
    new THREE.MeshStandardMaterial({ color: "#161718", roughness: 0.35 }),
  );
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.1, 16),
    new THREE.MeshStandardMaterial({ color: "#3a3c3e", roughness: 0.6 }),
  );
  grip.position.y = 0.22;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.012, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: "#c9cccf", metalness: 1, roughness: 0.3 }),
  );
  cone.position.y = 0.31 + 0.025;
  const lead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.002, 0.002, 0.03, 6),
    new THREE.MeshStandardMaterial({ color: "#2b2b2b" }),
  );
  lead.position.y = 0.37;
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0125, 0.0125, 0.04, 16),
    new THREE.MeshStandardMaterial({ color: SKY.accent, roughness: 0.5 }),
  );
  cap.position.y = -0.33;
  [body, grip, cone, lead, cap].forEach((m) => {
    m.castShadow = true;
    g.add(m);
  });
  g.rotation.z = Math.PI / 2;
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.y = 0.013;
  return holder;
}

/** Steel rule with engraved ticks. */
export function makeRule() {
  const tex = canvasTexture(2048, 220, (ctx) => {
    const gr = ctx.createLinearGradient(0, 0, 0, 220);
    gr.addColorStop(0, "#eef0f1");
    gr.addColorStop(0.5, "#d9dcde");
    gr.addColorStop(1, "#eceeef");
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 2048, 220);
    ctx.strokeStyle = "rgba(30,34,38,0.7)";
    for (let i = 0; i <= 300; i++) {
      const x = 24 + i * 6.66;
      const len = i % 10 === 0 ? 60 : i % 5 === 0 ? 40 : 22;
      ctx.lineWidth = i % 10 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, len);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(30,34,38,0.8)";
    ctx.font = "600 22px monospace";
    for (let i = 1; i < 30; i++) ctx.fillText(String(i), 24 + i * 66.6 - 8, 92);
  });
  const metal = new THREE.MeshStandardMaterial({ color: "#c7cacd", metalness: 0.9, roughness: 0.35 });
  const top = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.6, roughness: 0.4 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.006, 0.12), [metal, metal, top, metal, metal, metal]);
  m.position.y = 0.003;
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Translucent set square with a triangular cut-out. */
export function makeSetSquare() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.95, 0);
  s.lineTo(0, 0.95 * Math.tan(Math.PI / 6) * 1.7);
  s.lineTo(0, 0);
  const hole = new THREE.Path();
  hole.moveTo(0.15, 0.12);
  hole.lineTo(0.55, 0.12);
  hole.lineTo(0.15, 0.12 + 0.4 * Math.tan(Math.PI / 6) * 1.7);
  hole.lineTo(0.15, 0.12);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshPhysicalMaterial({
      color: "#b8dfe2",
      roughness: 0.15,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  m.castShadow = true;
  return m;
}

/** Matte black mug of coffee. */
export function makeMug() {
  const g = new THREE.Group();
  const v = (x: number, y: number) => new THREE.Vector2(x, y);
  const black = new THREE.MeshStandardMaterial({ color: "#1b1c1e", roughness: 0.5, side: THREE.DoubleSide });
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(
      [v(0, 0), v(0.125, 0), v(0.135, 0.01), v(0.14, 0.26), v(0.128, 0.262), v(0.124, 0.03), v(0, 0.025)],
      48,
    ),
    black,
  );
  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.124, 40),
    new THREE.MeshStandardMaterial({ color: "#3a2a20", roughness: 0.25 }),
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.21;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 12, 24, Math.PI * 1.1), black);
  handle.rotation.z = -Math.PI * 0.55;
  handle.position.set(0.148, 0.13, 0);
  [body, handle].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });
  g.add(body, coffee, handle);
  return g;
}

/** Roll of tracing paper with a red band. */
export function makeTracingRoll() {
  const g = new THREE.Group();
  const paper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 1.0, 32),
    new THREE.MeshStandardMaterial({ color: "#f5f5f2", roughness: 0.9 }),
  );
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0615, 0.0615, 0.02, 32),
    new THREE.MeshStandardMaterial({ color: SKY.accent, roughness: 0.6 }),
  );
  band.position.y = -0.18;
  paper.castShadow = band.castShadow = true;
  g.add(paper, band);
  g.rotation.z = Math.PI / 2;
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.y = 0.06;
  return holder;
}
