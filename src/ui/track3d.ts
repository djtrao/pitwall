/**
 * 3D view of the race (test option). It draws the same track and the same car positions as the
 * 2D TrackView (which keeps running underneath and works out where every car is), with three.js:
 * asphalt, kerbs, pit lane, grandstands, garages, tyre stacks, trees and low-poly F1 cars.
 * Overview: a tilted camera over the whole track. Following a car: a chase camera behind it.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { TrackView } from './trackview';

/** chase: perspective camera, behind a followed car. diorama: Kenney Racing Kit look, fixed tilted view. */
export type View3D = 'chase' | 'diorama';

type World = ReturnType<TrackView['world3d']>;

const ASPHALT = 0x5c6370;
const GRASS = 0x2f9e55;

export class Track3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera | THREE.OrthographicCamera = new THREE.PerspectiveCamera(45, 1, 1, 20000);
  private kit: Record<string, THREE.Object3D> | null = null;
  private world: THREE.Group | null = null;
  private version = -1;
  private cars = new Map<string, THREE.Group>();
  private sc: { silver: THREE.Group; green: THREE.Group } | null = null;
  private ring: THREE.Mesh;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private geo: World | null = null;
  private w = 1;
  private h = 1;

  constructor(
    private cv: HTMLCanvasElement,
    private tv: TrackView,
    private mode: View3D = 'chase',
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    if (mode === 'diorama') {
      this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 20000);
      this.scene.background = new THREE.Color(0x1f2b33);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.9));
      const sun = new THREE.DirectionalLight(0xffffff, 1.5);
      sun.position.set(-500, 900, 300);
      this.scene.add(sun);
      loadKit().then((k) => {
        this.kit = k;
        this.version = -1; // rebuild with the models
      });
    } else {
      this.scene.background = new THREE.Color(0x8ec9ff);
      this.scene.fog = new THREE.Fog(0x8ec9ff, 2500, 6000);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x3a6b3a, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.6);
      sun.position.set(-400, 900, -300);
      this.scene.add(sun);
    }
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.84, 40), new THREE.MeshBasicMaterial({ color: 0xffd200, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.scene.add(this.ring);
    this.fit();
  }

  fit(): void {
    const box = this.cv.parentElement!;
    this.w = box.clientWidth || 320;
    this.h = box.clientHeight || 230;
    this.renderer.setSize(this.w, this.h, false);
    this.cv.style.width = `${this.w}px`;
    this.cv.style.height = `${this.h}px`;
    if (this.camera instanceof THREE.PerspectiveCamera) {
      this.camera.aspect = this.w / this.h;
      this.camera.updateProjectionMatrix();
    }
  }

  dispose(): void {
    this.renderer.dispose();
  }

  /* ------------------------------------------------------------ the track */

  private build(): void {
    if (this.world) this.scene.remove(this.world);
    const g = (this.geo = this.tv.world3d());
    const grp = new THREE.Group();
    const { pts, nrm, tw } = g;
    const N = pts.length;
    const mat = (color: number) => new THREE.MeshLambertMaterial({ color });

    // grass
    const dio = this.mode === 'diorama';
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(g.w * 8, g.h * 8), mat(dio ? 0x26343e : GRASS));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(g.w / 2, -0.5, g.h / 2);
    grp.add(ground);

    // a flat ribbon along the track between two sideways offsets
    const ribbon = (lat0: number, lat1: number, y: number, color: number | ((i: number) => number), from = 0, to = 1, step = 1) => {
      const pos: number[] = [];
      const col: number[] = [];
      const i0 = Math.round(from * N), i1 = Math.round(to * N);
      const c = new THREE.Color();
      for (let i = i0; i < i1; i += step) {
        const a = ((i % N) + N) % N, b = (((i + step) % N) + N) % N;
        const p = (k: number, lat: number) => [pts[k][0] + nrm[k][0] * lat, y, pts[k][1] + nrm[k][1] * lat];
        const q = [p(a, lat0), p(a, lat1), p(b, lat0), p(b, lat1)];
        pos.push(...q[0], ...q[2], ...q[1], ...q[1], ...q[2], ...q[3]);
        c.set(typeof color === 'function' ? color(i) : color);
        for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      grp.add(m);
    };
    // white edge lines, then the asphalt
    if (dio) ribbon(-tw / 2 - 5, tw / 2 + 5, -0.2, 0x8fd9b6); // mint border like the Kenney kit
    ribbon(-tw / 2 - 1.5, tw / 2 + 1.5, 0, 0xfafafa);
    ribbon(-tw / 2, tw / 2, 0.3, dio ? 0x6b7480 : ASPHALT);
    // pit lane
    ribbon(g.pitLat - tw * 0.25 - 1.5, g.pitLat + tw * 0.25 + 1.5, 0.1, 0xfafafa, g.pitFrom, g.pitTo);
    ribbon(g.pitLat - tw * 0.25, g.pitLat + tw * 0.25, 0.35, ASPHALT, g.pitFrom, g.pitTo);
    // kerbs: orange and white stripes on both sides of the corners
    for (const [a, b] of g.kerbs)
      for (const side of [-1, 1]) ribbon(side * tw * 0.44, side * tw * 0.66, 0.6, (i) => (Math.floor(i / 3) % 2 ? (dio ? 0xe0473f : 0xe86a17) : 0xfafafa), a, b);
    // chequered start line
    for (let r = -2; r < 2; r++)
      for (let s = 0; s < 2; s++) {
        const sq = tw / 4;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(sq, sq), new THREE.MeshBasicMaterial({ color: (r + s) % 2 === 0 ? 0xffffff : 0x111111 }));
        m.rotation.x = -Math.PI / 2;
        const p = pts[0], n = nrm[0];
        m.position.set(p[0] + n[0] * (r + 0.5) * sq - n[1] * (s - 0.5) * sq, 0.8, p[1] + n[1] * (r + 0.5) * sq + n[0] * (s - 0.5) * sq);
        m.rotation.z = -Math.atan2(n[1], n[0]);
        grp.add(m);
      }

    // scenery from the 2D view (same spots): Kenney models in the diorama, own shapes otherwise
    if (dio && this.kit) this.kitScenery(grp, g);
    else if (!dio) {
      for (const d of g.decos) {
        const o = deco(d.name, d.size);
        if (!o) continue;
        o.position.set(d.x, 0, d.y);
        o.rotation.y = -d.angle;
        grp.add(o);
      }
    }
    this.world = grp;
    this.scene.add(grp);
    this.version = this.tv.geoVersion;
  }

  /** Diorama scenery from the Kenney Racing Kit, placed where the 2D view has its decorations. */
  private kitScenery(grp: THREE.Group, g: World): void {
    const kit = this.kit!;
    const S = g.tw * 1.1; // one kit tile ≈ the road width
    const put = (name: string, x: number, z: number, angle: number, scale = 1) => {
      const m = kit[name]?.clone();
      if (!m) return;
      m.scale.setScalar(S * scale);
      m.position.set(x, 0, z);
      m.rotation.y = -angle;
      grp.add(m);
    };
    const facing = (x: number, z: number) => {
      // angle that turns a model's front (+z) towards the nearest bit of track
      let best = 0, bd = Infinity;
      for (let i = 0; i < g.pts.length; i += 4) {
        const d = Math.hypot(g.pts[i][0] - x, g.pts[i][1] - z);
        if (d < bd) (bd = d), (best = i);
      }
      return Math.atan2(g.pts[best][1] - z, g.pts[best][0] - x) - Math.PI / 2;
    };
    let garage = 0;
    for (const d of g.decos) {
      if (d.name.startsWith('tribune')) put('grandStandCovered', d.x, d.y, facing(d.x, d.y), 1.15);
      else if (d.name.startsWith('tent')) put(garage++ % 4 === 1 ? 'pitsOffice' : 'pitsGarage', d.x, d.y, facing(d.x, d.y), 0.85);
      else if (d.name.startsWith('tree')) put(d.name === 'tree_large' ? 'treeLarge' : 'treeSmall', d.x, d.y, d.angle, 1.4);
      else if (d.name.startsWith('tires')) put(d.name.includes('white') ? 'barrierWhite' : 'barrierRed', d.x, d.y, facing(d.x, d.y), 1.6);
    }
    // start gantry with lights over the line, a chequered flag, a few billboards and tents
    const [sx, sz] = g.xy(0, -g.tw * 0.62);
    const h0 = Math.atan2(g.pts[2][1] - g.pts[0][1], g.pts[2][0] - g.pts[0][0]);
    put('overheadLights', sx, sz, h0 - Math.PI / 2, 1.05);
    const [fx, fz] = g.xy(0.006, -g.tw * 0.9);
    put('flagCheckers', fx, fz, h0, 1);
    for (const f of [0.15, 0.4, 0.65, 0.88]) {
      const [x, z] = g.xy(f, g.tw * 1.9 * (f > 0.5 ? 1 : -1));
      put('billboard', x, z, facing(x, z) + Math.PI, 1.2);
    }
  }

  /* ------------------------------------------------------------ every frame */

  render(followId: string | null, now = performance.now()): void {
    if (this.version !== this.tv.geoVersion || !this.geo) this.build();
    const g = this.geo!;
    const f = this.tv.frame3d;
    const L = g.carLen;
    const seen = new Set<string>();
    const glow = 0.25 + 0.25 * Math.sin((now / 1000) * 3);
    for (const c of f.cars) {
      const key = c.golden ? `${c.id}:gold` : c.id;
      let m = this.cars.get(key);
      if (!m) {
        m = c.golden ? goldCar() : f1Car(c.color);
        this.cars.set(key, m);
        this.scene.add(m);
      }
      if (c.golden) (m.userData.gold as THREE.MeshStandardMaterial).emissiveIntensity = glow;
      m.visible = true;
      m.scale.setScalar(L);
      m.position.set(c.x, 0, c.y);
      m.rotation.y = -c.a;
      seen.add(key);
    }
    for (const [id, m] of this.cars) if (!seen.has(id)) m.visible = false;
    // safety car
    if (!this.sc) {
      this.sc = { silver: gtCar(0xc9cdd2, 0xe10600), green: gtCar(0x0f6b45, 0xc8e600) };
      this.scene.add(this.sc.silver, this.sc.green);
    }
    for (const look of ['silver', 'green'] as const) {
      const m = this.sc[look];
      m.visible = !!f.sc && f.sc.look === look;
      if (f.sc && m.visible) {
        m.scale.setScalar(L * 1.05);
        m.position.set(f.sc.x, 0, f.sc.y);
        m.rotation.y = -f.sc.a;
        const on = Math.floor(now / 250) % 2 === 0;
        (m.userData.lamps as THREE.Mesh[]).forEach((l, i) => ((l.material as THREE.MeshBasicMaterial).color.set((i % 2 === 0) === on ? 0xffb000 : 0x5a3a00)));
      }
    }

    // camera
    const fc = followId ? f.cars.find((c) => c.id === followId) : undefined;
    const pos = new THREE.Vector3();
    const look = new THREE.Vector3();
    if (this.mode === 'diorama') {
      this.dioramaCamera(fc, g);
      this.ring.visible = !!fc;
      if (fc) {
        this.ring.scale.setScalar(L * 0.9);
        this.ring.position.set(fc.x, 0.9, fc.y);
      }
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (fc) {
      const dx = Math.cos(fc.a), dz = Math.sin(fc.a);
      pos.set(fc.x - dx * L * 7, L * 3.2, fc.y - dz * L * 7);
      look.set(fc.x + dx * L * 4, 0, fc.y + dz * L * 4);
      this.ring.visible = true;
      this.ring.scale.setScalar(L * 0.9);
      this.ring.position.set(fc.x, 0.9, fc.y);
    } else {
      // tilted view over the whole track
      const cx = g.w / 2, cz = g.h / 2;
      const span = Math.max(g.w, (g.h / (this.w / this.h)) * 1.3);
      const dist = span * 1.0;
      pos.set(cx, dist * 0.62, cz + dist * 0.78);
      look.set(cx, 0, cz + g.h * 0.06);
      this.ring.visible = false;
    }
    if (!this.camInit) {
      this.camPos.copy(pos);
      this.camLook.copy(look);
      this.camInit = true;
    }
    this.camPos.lerp(pos, fc ? 0.15 : 0.08);
    this.camLook.lerp(look, fc ? 0.2 : 0.08);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.renderer.render(this.scene, this.camera);
  }

  private dZoom = 1;
  private dCenter = new THREE.Vector3();

  /** Diorama: an orthographic camera from a corner, tilted like the Kenney pictures; zooms on a followed car. */
  private dioramaCamera(fc: { x: number; y: number } | undefined, g: World): void {
    const cam = this.camera as THREE.OrthographicCamera;
    const goalCenter = fc ? new THREE.Vector3(fc.x, 0, fc.y) : new THREE.Vector3(g.w / 2, 0, g.h / 2);
    const goalZoom = fc ? 3 : 1;
    if (!this.camInit) {
      this.dCenter.copy(goalCenter);
      this.dZoom = goalZoom;
      this.camInit = true;
    }
    this.dCenter.lerp(goalCenter, 0.1);
    this.dZoom += (goalZoom - this.dZoom) * 0.1;
    // the whole track fits: half the diagonal, a bit of margin, and the tilt squashes the depth
    const half = Math.hypot(g.w, g.h) * 0.5 * 1.02;
    const aspect = this.w / this.h;
    const vh = (aspect > 1 ? half * 0.6 : (half * 0.8) / aspect) / this.dZoom;
    cam.left = -vh * aspect;
    cam.right = vh * aspect;
    cam.top = vh;
    cam.bottom = -vh;
    cam.updateProjectionMatrix();
    const az = Math.PI / 4, el = (35 * Math.PI) / 180, R = 3000;
    cam.position.set(this.dCenter.x + R * Math.cos(el) * Math.sin(az), R * Math.sin(el), this.dCenter.z + R * Math.cos(el) * Math.cos(az));
    cam.lookAt(this.dCenter);
  }

  /** The car under a tap (screen px inside the canvas), or null. */
  carAt(x: number, y: number): string | null {
    let best: string | null = null;
    let bd = 34;
    const v = new THREE.Vector3();
    for (const c of this.tv.frame3d.cars) {
      v.set(c.x, 0, c.y).project(this.camera);
      if (v.z > 1) continue;
      const sx = ((v.x + 1) / 2) * this.w, sy = ((1 - v.y) / 2) * this.h;
      const d = Math.hypot(sx - x, sy - y);
      if (d < bd) (bd = d), (best = c.id);
    }
    return best;
  }
}

/* ------------------------------------------------------------------ models */

const KIT = ['grandStandCovered', 'pitsGarage', 'pitsOffice', 'treeLarge', 'treeSmall', 'barrierRed', 'barrierWhite', 'overheadLights', 'billboard', 'flagCheckers'];
let kitPromise: Promise<Record<string, THREE.Object3D>> | null = null;

/** Kenney Racing Kit models (CC0), centred on their footprint and standing on the ground. */
function loadKit(): Promise<Record<string, THREE.Object3D>> {
  kitPromise ??= (async () => {
    const loader = new GLTFLoader();
    const base = `${import.meta.env.BASE_URL}kenney/racing3d/`;
    const out: Record<string, THREE.Object3D> = {};
    await Promise.all(
      KIT.map(async (n) => {
        try {
          const gl = await loader.loadAsync(`${base}${n}.gltf`);
          const root = gl.scene;
          const holder = new THREE.Group();
          // the kit's scene places each model somewhere on a map: move it back to the origin
          for (const ch of root.children) ch.position.set(0, ch.position.y, 0);
          const box = new THREE.Box3().setFromObject(root);
          const c = box.getCenter(new THREE.Vector3());
          root.position.set(-c.x, -box.min.y, -c.z);
          holder.add(root);
          out[n] = holder;
        } catch {
          /* a missing model just leaves a gap */
        }
      }),
    );
    return out;
  })();
  return kitPromise;
}

const lambert = (color: number | string) => new THREE.MeshLambertMaterial({ color });
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
};

/** A low-poly F1 car 1 unit long, nose along +x (scaled to the car length). */
function f1Car(color: string): THREE.Group {
  const g = new THREE.Group();
  const body = lambert(color);
  const dark = lambert(0x1b1b1b);
  const tyre = new THREE.CylinderGeometry(0.085, 0.085, 0.07, 12);
  g.add(box(0.5, 0.07, 0.13, body, 0.05, 0.08)); // monocoque
  g.add(box(0.3, 0.05, 0.07, body, 0.38, 0.06)); // nose
  g.add(box(0.36, 0.08, 0.3, body, -0.08, 0.075)); // sidepods
  g.add(box(0.06, 0.02, 0.4, body, 0.5, 0.03)); // front wing
  g.add(box(0.07, 0.03, 0.34, dark, -0.45, 0.2)); // rear wing
  g.add(box(0.04, 0.12, 0.04, dark, -0.42, 0.13)); // wing pillar
  g.add(box(0.14, 0.1, 0.08, body, -0.22, 0.15)); // engine cover / airbox
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), lambert(0xffd200));
  helmet.position.set(0.04, 0.15, 0);
  g.add(helmet);
  for (const [x, z] of [
    [0.3, 0.19],
    [0.3, -0.19],
    [-0.32, 0.19],
    [-0.32, -0.19],
  ]) {
    const w = new THREE.Mesh(tyre, dark);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.085, z);
    g.add(w);
  }
  return g;
}

/** The golden car in 3D: shiny metallic gold that glows softly (see net/golden.ts). */
function goldCar(): THREE.Group {
  const g = f1Car('#ffd23f');
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc928, metalness: 0.85, roughness: 0.25, emissive: 0xffb000, emissiveIntensity: 0.3 });
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && (m.material as THREE.MeshLambertMaterial).color?.getHex() === new THREE.Color('#ffd23f').getHex()) m.material = gold;
  });
  g.userData.gold = gold;
  return g;
}

/** The safety car: a GT sports car with a light bar (1 unit long, nose along +x). */
function gtCar(color: number, stripe: number): THREE.Group {
  const g = new THREE.Group();
  const body = lambert(color);
  const glass = lambert(0x1d2733);
  const dark = lambert(0x1b1b1b);
  g.add(box(1, 0.16, 0.44, body, 0, 0.12)); // body
  g.add(box(0.42, 0.13, 0.38, glass, -0.08, 0.26)); // cabin
  g.add(box(0.3, 0.02, 0.36, body, -0.08, 0.33)); // roof
  g.add(box(1.01, 0.161, 0.05, lambert(stripe), 0, 0.121, 0.05));
  g.add(box(1.01, 0.161, 0.05, lambert(stripe), 0, 0.121, -0.05));
  g.add(box(0.06, 0.03, 0.44, dark, -0.47, 0.25)); // rear wing
  const lamps: THREE.Mesh[] = [];
  for (const z of [-0.1, -0.04, 0.04, 0.1]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.05), new THREE.MeshBasicMaterial({ color: 0xffb000 }));
    l.position.set(-0.06, 0.36, z);
    g.add(l);
    lamps.push(l);
  }
  g.userData.lamps = lamps;
  const tyre = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12);
  for (const [x, z] of [
    [0.3, 0.22],
    [0.3, -0.22],
    [-0.3, 0.22],
    [-0.3, -0.22],
  ]) {
    const w = new THREE.Mesh(tyre, dark);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.09, z);
    g.add(w);
  }
  return g;
}

/** Scenery next to the track (names from the 2D view's decorations). */
function deco(name: string, size: number): THREE.Object3D | null {
  const g = new THREE.Group();
  if (name.startsWith('tree')) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.06, size * 0.08, size * 0.35, 6), lambert(0x6b4423));
    trunk.position.y = size * 0.17;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(size * 0.42, size * 0.9, 8), lambert(name === 'tree_large' ? 0x1e7a3c : 0x2c9a4a));
    crown.position.y = size * 0.75;
    g.add(trunk, crown);
    return g;
  }
  if (name.startsWith('tribune')) {
    // stepped grandstand with a roof
    const seat = lambert(0x9aa3ad);
    for (let i = 0; i < 4; i++) g.add(box(size, size * 0.06 * (i + 1), size * 0.08, seat, 0, size * 0.03 * (i + 1), size * 0.08 * i));
    const crowd = lambert(name.includes('red') ? 0xd94040 : 0x4a7ad9);
    for (let i = 0; i < 4; i++) g.add(box(size * 0.95, size * 0.02, size * 0.05, crowd, 0, size * 0.06 * (i + 1) + 0.5, size * 0.08 * i));
    g.add(box(size * 1.04, size * 0.02, size * 0.4, lambert(0xeeeeee), 0, size * 0.36, size * 0.13));
    for (const x of [-0.48, 0.48]) g.add(box(size * 0.03, size * 0.36, size * 0.03, lambert(0x888888), x * size, size * 0.18, size * 0.3));
    return g;
  }
  if (name.startsWith('tent')) {
    const c = name.includes('blue') ? 0x2f7de1 : 0xe23b3b;
    g.add(box(size, size * 0.4, size * 0.8, lambert(0xf2f2f2), 0, size * 0.2));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(size * 0.72, size * 0.35, 4), lambert(c));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = size * 0.57;
    roof.scale.set(1, 1, 0.8);
    g.add(roof);
    return g;
  }
  if (name.startsWith('tires')) {
    const c = name.includes('white') ? 0xf0f0f0 : 0xd93030;
    const t = new THREE.CylinderGeometry(size * 0.22, size * 0.22, size * 0.15, 10);
    for (const x of [-0.3, 0, 0.3])
      for (let k = 0; k < 3; k++) {
        const m = new THREE.Mesh(t, lambert(k === 1 ? c : 0x1b1b1b));
        m.position.set(x * size, size * (0.08 + k * 0.15), 0);
        g.add(m);
      }
    return g;
  }
  return null;
}
