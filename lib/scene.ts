import * as THREE from "three";
import { createPages, type Page } from "./pages";

// Book dimensions (world units, 1 ≈ 15 cm)
const W = 1.6; // page width
const H = 1.0; // page height (16:10)
const SEG = 48; // bend segments along a page
const CT = 0.028; // board thickness
const WC = W + 0.035;
const HC = H + 0.05;
const EPS = 0.0024; // paper thickness

export type SceneOptions = {
  onSpreadChange?: (spread: number) => void;
  onReady?: () => void;
  reducedMotion?: boolean;
};

export type SceneAPI = {
  spreads: number;
  next: () => void;
  prev: () => void;
  goTo: (n: number) => void;
  /** Stop rendering (e.g. while an overlay covers the scene). */
  setPaused: (paused: boolean) => void;
  dispose: () => void;
};

type Tween = { from: number; to: number; t0: number; dur: number };
type Leaf = {
  theta: number;
  tween: Tween | null;
  dir: number;
  drawn: number; // last theta used for geometry
  geom?: THREE.BufferGeometry;
  front?: THREE.Mesh;
  back?: THREE.Mesh;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ─── geometry helpers ─────────────────────────────────────────

function leafGeometry() {
  const g = new THREE.BufferGeometry();
  const n = (SEG + 1) * 2;
  const uv = new Float32Array(n * 2);
  for (let r = 0; r < 2; r++)
    for (let j = 0; j <= SEG; j++) {
      const k = r * (SEG + 1) + j;
      uv[k * 2] = j / SEG;
      uv[k * 2 + 1] = r === 0 ? 1 : 0;
    }
  const idx: number[] = [];
  for (let j = 0; j < SEG; j++) {
    const a = j;
    const b = SEG + 1 + j;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  g.setIndex(idx);
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Bend a leaf around the spine (z axis). theta: 0 = flat right, PI = flat left. */
function deform(g: THREE.BufferGeometry, theta: number, bend: number, baseY: number) {
  const p = g.attributes.position.array as Float32Array;
  const du = W / SEG;
  let x = 0;
  let y = 0;
  const lift = Math.sin(theta);
  for (let j = 0; j <= SEG; j++) {
    if (j > 0) {
      const u = (j - 0.5) / SEG;
      const a = clamp(theta + bend * lift * Math.pow(u, 1.6), 0, Math.PI);
      x += Math.cos(a) * du;
      y += Math.sin(a) * du;
    }
    for (let r = 0; r < 2; r++) {
      const k = (r * (SEG + 1) + j) * 3;
      p[k] = x;
      p[k + 1] = baseY + y;
      p[k + 2] = r === 0 ? -H / 2 : H / 2;
    }
  }
  g.attributes.position.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function woodTexture() {
  const t = canvasTexture(2048, 1024, (ctx) => {
    ctx.fillStyle = "#0c0a09";
    ctx.fillRect(0, 0, 2048, 1024);
    let s = 42;
    const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let k = 0; k < 520; k++) {
      const y0 = r() * 1024;
      const amp = 2 + r() * 10;
      const freq = 0.002 + r() * 0.004;
      const ph = r() * 10;
      const light = r() > 0.6;
      ctx.strokeStyle = light
        ? `rgba(70,52,38,${0.05 + r() * 0.12})`
        : `rgba(0,0,0,${0.15 + r() * 0.3})`;
      ctx.lineWidth = 0.6 + r() * 2.4;
      ctx.beginPath();
      for (let x = 0; x <= 2048; x += 16) {
        const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 3.1 + ph) * amp * 0.3;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
}

function latteTexture() {
  return canvasTexture(512, 512, (ctx) => {
    const g = ctx.createRadialGradient(256, 256, 40, 256, 256, 256);
    g.addColorStop(0, "#8a5a36");
    g.addColorStop(0.7, "#6b4126");
    g.addColorStop(1, "#3b2214");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.filter = "blur(6px)";
    ctx.fillStyle = "rgba(246,236,220,0.95)";
    // heart
    ctx.beginPath();
    ctx.moveTo(256, 380);
    ctx.bezierCurveTo(120, 300, 120, 160, 210, 160);
    ctx.bezierCurveTo(240, 160, 256, 190, 256, 210);
    ctx.bezierCurveTo(256, 190, 272, 160, 302, 160);
    ctx.bezierCurveTo(392, 160, 392, 300, 256, 380);
    ctx.fill();
    ctx.filter = "blur(3px)";
    ctx.fillStyle = "rgba(120,78,48,0.9)";
    ctx.beginPath();
    ctx.ellipse(256, 240, 40, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

// ─── props ────────────────────────────────────────────────────

function makeCoffee() {
  const g = new THREE.Group();
  const ceramic = new THREE.MeshPhysicalMaterial({
    color: "#f3f2ee",
    roughness: 0.18,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    side: THREE.DoubleSide,
  });
  const v = (x: number, y: number) => new THREE.Vector2(x, y);
  const saucer = new THREE.Mesh(
    new THREE.LatheGeometry(
      [v(0, 0), v(0.12, 0), v(0.125, 0.006), v(0.2, 0.012), v(0.25, 0.03), v(0.258, 0.035), v(0.25, 0.037), v(0.2, 0.021), v(0.12, 0.017), v(0, 0.017)],
      64,
    ),
    ceramic,
  );
  const cup = new THREE.Mesh(
    new THREE.LatheGeometry(
      [v(0, 0), v(0.06, 0), v(0.066, 0.006), v(0.082, 0.03), v(0.11, 0.09), v(0.134, 0.15), v(0.14, 0.172), v(0.133, 0.174), v(0.127, 0.155), v(0.104, 0.095), v(0.076, 0.04), v(0, 0.03)],
      64,
    ),
    ceramic,
  );
  cup.position.y = 0.017;
  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.128, 48),
    new THREE.MeshPhysicalMaterial({ map: latteTexture(), roughness: 0.55, clearcoat: 0.3 }),
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.017 + 0.152;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 14, 28, Math.PI * 1.15), ceramic);
  handle.rotation.z = -Math.PI * 0.575;
  handle.position.set(0.148, 0.017 + 0.105, 0);
  [saucer, cup, handle].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });
  g.add(saucer, cup, coffee, handle);
  return g;
}

function makeSucculent() {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.095, 0.16, 48),
    new THREE.MeshStandardMaterial({ color: "#2e2c2a", roughness: 0.92 }),
  );
  pot.position.y = 0.08;
  pot.castShadow = pot.receiveShadow = true;
  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(0.105, 32),
    new THREE.MeshStandardMaterial({ color: "#17120e", roughness: 1 }),
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.152;
  g.add(pot, soil);

  const leafGeo = new THREE.SphereGeometry(1, 18, 12);
  leafGeo.scale(0.032, 0.013, 0.085);
  leafGeo.translate(0, 0, 0.07);
  const rings = [
    { n: 12, tilt: 0.22, s: 1, c: "#6f8768" },
    { n: 10, tilt: 0.55, s: 0.82, c: "#7f9a78" },
    { n: 7, tilt: 0.9, s: 0.62, c: "#93ad8b" },
    { n: 5, tilt: 1.2, s: 0.42, c: "#a9c09f" },
  ];
  rings.forEach((ring, ri) => {
    const mat = new THREE.MeshStandardMaterial({ color: ring.c, roughness: 0.55 });
    for (let k = 0; k < ring.n; k++) {
      const m = new THREE.Mesh(leafGeo, mat);
      m.rotation.set(-ring.tilt, (k / ring.n) * Math.PI * 2 + ri * 0.4, 0, "YXZ");
      m.scale.setScalar(ring.s);
      m.position.y = 0.155 + ri * 0.008;
      m.castShadow = true;
      g.add(m);
    }
  });
  return g;
}

function makePencil() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.9, 6),
    new THREE.MeshStandardMaterial({ color: "#141414", roughness: 0.45 }),
  );
  const wood = new THREE.Mesh(
    new THREE.ConeGeometry(0.016, 0.075, 6),
    new THREE.MeshStandardMaterial({ color: "#cfa57a", roughness: 0.8 }),
  );
  wood.position.y = 0.45 + 0.0375;
  const lead = new THREE.Mesh(
    new THREE.ConeGeometry(0.0055, 0.026, 12),
    new THREE.MeshStandardMaterial({ color: "#2a2a2a", roughness: 0.3, metalness: 0.4 }),
  );
  lead.position.y = 0.45 + 0.075 - 0.013;
  const ferrule = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.017, 0.05, 20),
    new THREE.MeshStandardMaterial({ color: "#b9a77a", roughness: 0.3, metalness: 1 }),
  );
  ferrule.position.y = -0.475;
  const eraser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.04, 20),
    new THREE.MeshStandardMaterial({ color: "#d8d4cc", roughness: 0.9 }),
  );
  eraser.position.y = -0.52;
  [body, wood, lead, ferrule, eraser].forEach((m) => {
    m.castShadow = true;
    g.add(m);
  });
  g.rotation.z = Math.PI / 2;
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.y = 0.0145;
  return holder;
}

function makeCards(cardPage: Page) {
  const g = new THREE.Group();
  const edge = new THREE.MeshStandardMaterial({ color: "#e9e7e1", roughness: 0.8 });
  const top = new THREE.MeshStandardMaterial({ map: cardPage.texture, roughness: 0.75 });
  for (let k = 0; k < 6; k++) {
    const last = k === 5;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.0045, 0.34),
      last ? [edge, edge, top, edge, edge, edge] : edge,
    );
    m.position.set((Math.random() - 0.5) * 0.012, 0.00225 + k * 0.0046, (Math.random() - 0.5) * 0.012);
    m.rotation.y = (Math.random() - 0.5) * 0.06;
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

// ─── main scene ───────────────────────────────────────────────

export function createScene(container: HTMLElement, opts: SceneOptions = {}): SceneAPI {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const phone = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, phone ? 1.5 : 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = "none";
  const canvas = renderer.domElement;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#000000");
  const fog = new THREE.Fog("#000000", 5, 11);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);

  // Environment: black room with a single warm lamp panel (lacquer reflections)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#000000");
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.72, 0.42).multiplyScalar(2.2), side: THREE.DoubleSide }),
  );
  panel.position.set(0.8, 4, -1.6);
  panel.lookAt(0, 0, 0);
  envScene.add(panel);
  const envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;

  // Lights
  const lamp = new THREE.SpotLight("#ffd29a", 80, 14, 0.52, 0.85, 2);
  lamp.position.set(0.9, 4.3, -1.5);
  lamp.target.position.set(0, 0, 0.15);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 1.5;
  lamp.shadow.camera.far = 9;
  lamp.shadow.bias = -0.0002;
  lamp.shadow.normalBias = 0.012;
  scene.add(lamp, lamp.target);
  scene.add(new THREE.HemisphereLight("#3b342e", "#000000", 0.18));
  const rim = new THREE.DirectionalLight("#8fa0c0", 0.12);
  rim.position.set(-4, 2, -3);
  scene.add(rim);

  // Desk
  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 10),
    new THREE.MeshPhysicalMaterial({
      map: woodTexture(),
      roughness: 0.42,
      clearcoat: 1,
      clearcoatRoughness: 0.16,
    }),
  );
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  scene.add(desk);

  // ─── Book ───
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const pages = createPages(maxAniso, WC / HC);
  const L = pages.fronts.length; // leaves including cover
  const spreads = L; // spread index 0..L

  const book = new THREE.Group();
  scene.add(book);

  const boardMat = new THREE.MeshStandardMaterial({ color: "#0e0e0e", roughness: 0.7 });
  const blockMat = new THREE.MeshStandardMaterial({ color: "#e6e2d8", roughness: 0.95 });
  const pickables: THREE.Object3D[] = [];

  // back board + final page
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(WC, CT, HC), boardMat);
  backBoard.position.set(WC / 2, CT / 2, 0);
  backBoard.castShadow = backBoard.receiveShadow = true;
  const finalPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, 0, 0),
    new THREE.MeshStandardMaterial({ map: pages.final.texture, roughness: 0.85 }),
  );
  finalPlane.position.y = CT + 0.0004;
  finalPlane.receiveShadow = true;
  finalPlane.userData.page = pages.final;
  book.add(backBoard, finalPlane);
  pickables.push(backBoard, finalPlane);

  // page blocks (visible paper thickness)
  const blockGeoR = new THREE.BoxGeometry(W - 0.006, 1, H - 0.006).translate(W / 2, 0.5, 0);
  const blockGeoL = new THREE.BoxGeometry(W - 0.006, 1, H - 0.006).translate(-W / 2, 0.5, 0);
  const blockR = new THREE.Mesh(blockGeoR, blockMat);
  const blockL = new THREE.Mesh(blockGeoL, blockMat);
  blockR.position.y = blockL.position.y = CT;
  blockR.receiveShadow = blockL.receiveShadow = true;
  book.add(blockR, blockL);

  // spine
  const spine = new THREE.Mesh(new THREE.BoxGeometry(CT, 1, HC).translate(-CT / 2, 0.5, 0), boardMat);
  spine.castShadow = true;
  book.add(spine);

  // front cover (leaf 0): rigid, pivots at spine
  const coverPivot = new THREE.Group();
  const coverBox = new THREE.Mesh(new THREE.BoxGeometry(WC, CT, HC), boardMat);
  coverBox.position.x = WC / 2;
  coverBox.castShadow = true;
  const faceGeo = new THREE.PlaneGeometry(WC, HC).rotateX(-Math.PI / 2).translate(WC / 2, 0, 0);
  const coverTop = new THREE.Mesh(
    faceGeo,
    new THREE.MeshStandardMaterial({ map: pages.fronts[0].texture, roughness: 0.62 }),
  );
  coverTop.position.y = CT / 2 + 0.0004;
  coverTop.userData.page = pages.fronts[0];
  const coverInside = new THREE.Mesh(
    faceGeo,
    new THREE.MeshStandardMaterial({ map: pages.backs[0].texture, roughness: 0.85, side: THREE.BackSide }),
  );
  coverInside.position.y = -CT / 2 - 0.0004;
  coverInside.receiveShadow = true;
  coverInside.userData.page = pages.backs[0];
  coverInside.userData.flip = true;
  coverPivot.add(coverBox, coverTop, coverInside);
  book.add(coverPivot);
  pickables.push(coverBox, coverTop, coverInside);

  const leaves: Leaf[] = [];
  leaves.push({ theta: 0, tween: null, dir: 1, drawn: -1 });
  for (let i = 1; i < L; i++) {
    const geom = leafGeometry();
    const front = new THREE.Mesh(
      geom,
      new THREE.MeshStandardMaterial({ map: pages.fronts[i].texture, roughness: 0.85 }),
    );
    const back = new THREE.Mesh(
      geom,
      new THREE.MeshStandardMaterial({ map: pages.backs[i].texture, roughness: 0.85, side: THREE.BackSide }),
    );
    front.receiveShadow = back.receiveShadow = true;
    front.userData.page = pages.fronts[i];
    back.userData.page = pages.backs[i];
    back.userData.flip = true;
    book.add(front, back);
    pickables.push(front, back);
    leaves.push({ theta: 0, tween: null, dir: 1, drawn: -1, geom, front, back });
  }

  // ─── Props ───
  const coffee = makeCoffee();
  coffee.position.set(1.9, 0, -0.78);
  coffee.rotation.y = -0.7;
  const plant = makeSucculent();
  plant.position.set(-2.15, 0, -0.65);
  const pencil = makePencil();
  pencil.position.set(-0.35, 0.0145, 0.9);
  pencil.rotation.y = -0.12;
  const cards = makeCards(pages.card);
  cards.position.set(2.0, 0, 0.72);
  cards.rotation.y = -0.22;
  scene.add(coffee, plant, pencil, cards);

  // ─── State ───
  let current = 0; // number of turned leaves
  let openT = 0;
  let openTarget = 0;
  let openFrom = 0;
  let openT0 = 0;
  let dragging: null | { leaf: number; forward: boolean; startX: number; startY: number; moved: boolean; theta: number; hitPage?: Page; uv?: THREE.Vector2 } = null;
  const mouse = new THREE.Vector2();
  const lean = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.04);
  let hoverPage: Page | null = null;
  const dur = opts.reducedMotion ? 0.35 : 1.0;

  const now = () => performance.now() / 1000;

  function tweenLeaf(i: number, to: number, delay = 0, d = dur) {
    const lf = leaves[i];
    lf.dir = to > lf.theta ? 1 : -1;
    const dist = Math.abs(to - lf.theta) / Math.PI;
    lf.tween = { from: lf.theta, to, t0: now() + delay, dur: Math.max(0.25, d * Math.max(dist, 0.4)) };
  }

  // Portrait (phone): read one page at a time. -1 = left page, 1 = right page.
  let focus = 1;
  let focusX = 0;
  const isPortrait = () => camera.aspect < 1;

  /** Next/prev with single-page steps on phones. */
  function step(dir: 1 | -1) {
    if (isPortrait() && current > 0 && current < L + 1) {
      if (dir === 1 && focus === -1) {
        focus = 1;
        return;
      }
      if (dir === -1 && focus === 1 && current < L + 1) {
        focus = -1;
        return;
      }
    }
    goTo(current + dir);
  }

  function goTo(n: number) {
    n = clamp(Math.round(n), 0, L);
    if (n === current || dragging) return;
    // land on the left page when going forward, the right page when going back
    focus = n > current ? -1 : 1;
    if (n === 1 && current === 0) focus = -1;
    const multi = Math.abs(n - current) > 1;
    const stagger = multi ? 0.08 : 0;
    const d = multi ? dur * 0.75 : dur;
    if (n > current) {
      for (let i = current; i < n; i++) tweenLeaf(i, Math.PI, (i - current) * stagger, d);
    } else {
      for (let i = current - 1; i >= n; i--) tweenLeaf(i, 0, (current - 1 - i) * stagger, d);
    }
    current = n;
    opts.onSpreadChange?.(current);
  }

  // ─── Picking ───
  function setPointer(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(mouse, camera);
  }

  function pick() {
    const hits = raycaster.intersectObjects(pickables, false);
    return hits[0];
  }

  function bookX(): number | null {
    const p = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(dragPlane, p)) return null;
    return book.worldToLocal(p).x;
  }

  function pageUV(hit: THREE.Intersection) {
    const page = hit.object.userData.page as Page | undefined;
    if (!page || !hit.uv) return null;
    const u = hit.object.userData.flip ? 1 - hit.uv.x : hit.uv.x;
    return { page, x: u * page.w, y: (1 - hit.uv.y) * page.h };
  }

  function onDown(e: PointerEvent) {
    setPointer(e);
    const hit = pick();
    if (!hit) return;
    const bx = bookX();
    if (bx === null) return;
    const r = canvas.getBoundingClientRect();
    const forward =
      current === 0 ? true : isPortrait() ? e.clientX - r.left > r.width / 2 : bx > 0;
    if (forward && current >= L) return;
    if (!forward && current <= 0) return;
    const leaf = forward ? current : current - 1;
    canvas.setPointerCapture(e.pointerId);
    dragging = { leaf, forward, startX: e.clientX, startY: e.clientY, moved: false, theta: leaves[leaf].theta };
    const pu = pageUV(hit);
    if (pu) {
      dragging.hitPage = pu.page;
      dragging.uv = new THREE.Vector2(pu.x, pu.y);
    }
  }

  function onMove(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    lean.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    setPointer(e);
    if (dragging) {
      if (!dragging.moved && Math.hypot(e.clientX - dragging.startX, e.clientY - dragging.startY) > 6) {
        dragging.moved = true;
        // leaves already flying settle first
        leaves.forEach((lf) => {
          if (lf.tween) {
            lf.theta = lf.tween.to;
            lf.tween = null;
          }
        });
      }
      if (dragging.moved) {
        const bx = bookX();
        if (bx !== null) {
          const lf = leaves[dragging.leaf];
          const t = clamp((W - bx) / (2 * W), 0, 1) * Math.PI;
          lf.dir = dragging.forward ? 1 : -1;
          lf.theta = t;
          lf.tween = null;
        }
      }
      canvas.style.cursor = "grabbing";
      return;
    }
    const hit = pick();
    canvas.style.cursor = hit ? "pointer" : "default";
    const pu = hit ? pageUV(hit) : null;
    const pg = pu?.page.video ? pu.page : null;
    if (pg !== hoverPage) {
      if (hoverPage?.video) {
        hoverPage.video.pause();
        hoverPage.playing = false;
        hoverPage.redraw();
      }
      hoverPage = pg;
      if (pg?.video) {
        pg.playing = true;
        pg.video.play().catch(() => {});
      }
    }
  }

  function onUp(e: PointerEvent) {
    if (!dragging) return;
    const d = dragging;
    dragging = null;
    canvas.style.cursor = "default";
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (!d.moved) {
      // click: contents rows jump, else turn
      if (d.hitPage && d.uv) {
        const row = d.hitPage.hits.find(
          (h) => d.uv!.x >= h.x && d.uv!.x <= h.x + h.w && d.uv!.y >= h.y && d.uv!.y <= h.y + h.h,
        );
        if (row && current > 0) {
          if (row.url) {
            if (/^(mailto:|tel:|\/)/.test(row.url)) window.location.href = row.url;
            else window.open(row.url, "_blank", "noopener,noreferrer");
            return;
          }
          if (row.spread !== undefined) return goTo(row.spread);
        }
      }
      return step(d.forward ? 1 : -1);
    }
    const lf = leaves[d.leaf];
    if (d.forward) {
      if (lf.theta > Math.PI * 0.3) {
        tweenLeaf(d.leaf, Math.PI);
        current = d.leaf + 1;
        focus = -1;
        opts.onSpreadChange?.(current);
      } else tweenLeaf(d.leaf, 0);
    } else {
      if (lf.theta < Math.PI * 0.7) {
        tweenLeaf(d.leaf, 0);
        current = d.leaf;
        focus = 1;
        opts.onSpreadChange?.(current);
      } else tweenLeaf(d.leaf, Math.PI);
    }
  }

  function onLeave() {
    lean.set(0, 0);
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", onLeave);

  // ─── Layout / camera ───
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const look = new THREE.Vector3();

  function framing(target: THREE.Vector3, dir: THREE.Vector3, w: number, h: number, out: THREE.Vector3) {
    const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
    const d = Math.max(w / 2 / (Math.tan(vf) * camera.aspect), h / 2 / Math.tan(vf));
    return out.copy(dir).normalize().multiplyScalar(d).add(target);
  }

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // ─── Loop ───
  let raf = 0;
  let paused = false;
  let last = now();
  let first = true;
  const smoothLean = new THREE.Vector2();

  function updateLeaves(t: number) {
    let rightCount = 0;
    let leftCount = 0;
    for (let i = 0; i < L; i++) {
      const lf = leaves[i];
      if (lf.tween) {
        const k = clamp((t - lf.tween.t0) / lf.tween.dur, 0, 1);
        lf.theta = lerp(lf.tween.from, lf.tween.to, easeInOut(k));
        if (k >= 1) lf.tween = null;
      }
      const f = lf.theta / Math.PI;
      if (i === 0) {
        coverPivot.rotation.z = lf.theta;
        coverPivot.position.y = lerp(CT + L * EPS + CT / 2, CT / 2, f) + Math.sin(lf.theta) * 0.02;
        continue;
      }
      rightCount += 1 - f;
      leftCount += f;
      if (lf.theta !== lf.drawn) {
        const base = lerp(CT + (L - i) * EPS, CT + i * EPS, f);
        deform(lf.geom!, lf.theta, 0.9 * lf.dir, base);
        lf.drawn = lf.theta;
        const moving = lf.theta > 0.01 && lf.theta < Math.PI - 0.01;
        lf.front!.castShadow = moving;
        lf.back!.castShadow = moving;
      }
    }
    blockR.scale.y = Math.max(0.0001, (rightCount - 0.6) * EPS);
    blockL.scale.y = Math.max(0.0001, (leftCount - 0.6) * EPS);
    blockR.visible = rightCount > 0.7;
    blockL.visible = leftCount > 0.7;
    const cf = leaves[0].theta / Math.PI;
    spine.scale.y = lerp(2 * CT + L * EPS, CT, cf);
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const t = now();
    const dt = Math.min(0.25, t - last);
    last = t;

    updateLeaves(t);

    // open/close progress: time-based so it is frame-rate independent
    const targetOpen = current > 0 ? 1 : 0;
    const openDur = opts.reducedMotion ? 0.3 : 1.6;
    if (openTarget !== targetOpen) {
      openTarget = targetOpen;
      openFrom = openT;
      openT0 = t;
    }
    openT = lerp(openFrom, openTarget, clamp((t - openT0) / openDur, 0, 1));
    const e = easeInOut(openT);

    book.position.x = lerp(-WC / 2, 0, e);
    book.rotation.y = lerp(0.12, 0, e);

    // camera framing
    const portrait = camera.aspect < 1;
    const closedTarget = portrait ? tmpA.set(0, 0, -0.55) : tmpA.set(-0.75, 0, 0.05);
    const closedPos = framing(
      closedTarget,
      new THREE.Vector3(0.12, 1, 0.95),
      portrait ? 2.2 : 3.9,
      portrait ? 2.8 : 2.0,
      new THREE.Vector3(),
    );
    // on phones, frame a single page and slide between left and right
    focusX += ((portrait ? focus * (W / 2) : 0) - focusX) * (1 - Math.exp(-dt * 5));
    const openLook = tmpB.set(focusX, 0, portrait ? 0 : 0.06);
    const openPos = framing(
      openLook,
      new THREE.Vector3(0, 1, portrait ? 0.22 : 0.3),
      portrait ? W + 0.12 : 3.5,
      portrait ? 1.2 : 1.35,
      new THREE.Vector3(),
    );

    smoothLean.lerp(lean, 1 - Math.exp(-dt * 3));
    camera.position.lerpVectors(closedPos, openPos, e);
    camera.position.x += smoothLean.x * 0.22;
    camera.position.y += smoothLean.y * 0.12;
    camera.position.z -= smoothLean.y * 0.12;
    look.lerpVectors(closedTarget, openLook, e);
    look.x += smoothLean.x * 0.05;
    camera.lookAt(look);
    // keep the scene out of the fog whatever the camera distance (phones sit further back)
    const camDist = camera.position.distanceTo(look);
    fog.near = camDist + 1;
    fog.far = camDist + 7;

    if (hoverPage?.playing) hoverPage.redraw();

    if (!paused) renderer.render(scene, camera);
    if (first) {
      first = false;
      opts.onReady?.();
    }
  }
  raf = requestAnimationFrame(frame);

  // redraw pages once web fonts are ready
  document.fonts?.ready.then(() => pages.all.forEach((p) => p.redraw()));

  return {
    spreads,
    next: () => step(1),
    prev: () => step(-1),
    goTo,
    setPaused(p: boolean) {
      paused = p;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      pages.all.forEach((p) => p.dispose());
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((mat) => {
          const mm = mat as THREE.MeshStandardMaterial;
          mm.map?.dispose();
          mm.dispose();
        });
      });
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
