import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  MAT,
  SKY,
  makeClutchPencil,
  makeDesk,
  makeMat,
  makeMug,
  makeRule,
  makeSetSquare,
  makeStudyModel,
  makeTracingRoll,
} from "./props";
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

// ─── main scene ───────────────────────────────────────────────

export function createScene(container: HTMLElement, opts: SceneOptions = {}): SceneAPI {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const phone = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, phone ? 1.5 : 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = "none";
  const canvas = renderer.domElement;

  // « Skylit »: pale drafting table under soft daylight
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY.bg);
  const fog = new THREE.Fog(SKY.bg, 5, 11);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.3;

  // Lights: bright sky + one soft sun from above
  scene.add(new THREE.HemisphereLight("#eef1f4", "#8d8f8b", 0.85));
  const sun = new THREE.DirectionalLight("#ffffff", 1.15);
  sun.position.set(-1.6, 6, 2.2);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -4.5;
  sun.shadow.camera.right = 4.5;
  sun.shadow.camera.top = 3.5;
  sun.shadow.camera.bottom = -3.5;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 14;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.01;
  sun.shadow.radius = 6;
  scene.add(sun, sun.target);

  // Desk + cutting mat
  scene.add(makeDesk());
  const mat = makeMat("ABOU BAKAYOKO · TAPIS DE COUPE A1 · 1 CM");
  mat.position.set(0, 0, 0.3);
  scene.add(mat);

  // ─── Book ───
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const pages = createPages(maxAniso, WC / HC);
  const L = pages.fronts.length; // leaves including cover
  const spreads = L; // spread index 0..L

  const book = new THREE.Group();
  book.position.y = MAT.h;
  scene.add(book);

  const boardMat = new THREE.MeshStandardMaterial({ color: "#8f8b83", roughness: 0.9 });
  const clothMat = new THREE.MeshStandardMaterial({ color: "#0d0e0f", roughness: 0.75 });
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
  const spine = new THREE.Mesh(new THREE.BoxGeometry(CT, 1, HC).translate(-CT / 2, 0.5, 0), clothMat);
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

  // ─── Props (drafting table) ───
  const model = makeStudyModel();
  model.position.set(-2.75, 0, -0.35);
  model.rotation.y = 0.12;
  const pencil = makeClutchPencil();
  pencil.position.set(-2.55, 0, 0.75);
  pencil.rotation.y = 0.32;
  const rule = makeRule();
  rule.position.set(-2.35, 0, 1.3);
  rule.rotation.y = 0.42;
  const square = makeSetSquare();
  square.position.set(2.0, MAT.h, 1.3);
  square.rotation.y = 0.35;
  const mug = makeMug();
  mug.position.set(2.75, 0, -0.55);
  mug.rotation.y = -0.6;
  const roll = makeTracingRoll();
  roll.position.set(1.75, 0, -1.75);
  roll.rotation.y = 0.08;
  scene.add(model, pencil, rule, square, mug, roll);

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
  let lift = 0;
  let liftTarget = 0;
  const dur = opts.reducedMotion ? 0.35 : 1.0;

  const now = () => performance.now() / 1000;

  function tweenLeaf(i: number, to: number, delay = 0, d = dur) {
    const lf = leaves[i];
    // start from the hover-lifted pose so the turn doesn't snap
    if (i === current && lf.theta === 0 && !lf.tween) lf.theta = lift;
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
    // lift the sheet that would turn next
    let wantLift = false;
    if (hit && current < L) {
      if (current === 0) wantLift = true;
      else {
        const bx = bookX();
        const r = canvas.getBoundingClientRect();
        wantLift = isPortrait() ? focus === 1 && e.clientX - r.left > r.width / 2 : bx !== null && bx > 0;
      }
    }
    liftTarget = wantLift && !opts.reducedMotion ? (current === 0 ? 0.1 : 0.16) : 0;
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
      // hover: the next sheet lifts a little at its edge
      const th = i === current && !lf.tween && lf.theta === 0 && !dragging ? lift : lf.theta;
      const f = th / Math.PI;
      if (i === 0) {
        coverPivot.rotation.z = th;
        coverPivot.position.y = lerp(CT + L * EPS + CT / 2, CT / 2, f) + Math.sin(th) * 0.02;
        continue;
      }
      rightCount += 1 - f;
      leftCount += f;
      if (th !== lf.drawn) {
        const base = lerp(CT + (L - i) * EPS, CT + i * EPS, f);
        deform(lf.geom!, th, th === lift && lf.theta === 0 ? 2.2 : 0.9 * lf.dir, base);
        lf.drawn = th;
        const moving = th > 0.01 && th < Math.PI - 0.01;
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

    lift += (liftTarget - lift) * (1 - Math.exp(-dt * 9));
    if (Math.abs(lift - liftTarget) < 0.0005) lift = liftTarget;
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
    book.rotation.y = lerp(0.04, 0, e);

    // camera framing
    const portrait = camera.aspect < 1;
    // closed: overhead view of the whole drafting table, book low and centred
    const closedTarget = portrait ? tmpA.set(0, 0, -0.95) : tmpA.set(0, 0, -0.95);
    const closedPos = framing(
      closedTarget,
      new THREE.Vector3(0, 1, 0.62),
      portrait ? 2.3 : 6.6,
      portrait ? 3.4 : 3.3,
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
