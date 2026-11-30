/**
 * A top-down F1 car in the flat Kenney style (thick darker outline, simple shapes).
 * Drawn around (0, 0) with the nose pointing to +x; `L` is the car length in px.
 */

/** The colour made darker (k < 1) or lighter (k > 1). */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1))));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const cache = new Map<string, HTMLCanvasElement>();
const RES = 120; // sprite length in px before scaling
/** Width : length of the car including wheels and wings (a real F1 car is about 2 m × 5.6 m). */
export const CAR_WIDTH = 0.4;

/** Paint the car once per colour into a small canvas, then just copy it (fast with 12 cars). */
function sprite(color: string): HTMLCanvasElement {
  const hit = cache.get(color);
  if (hit) return hit;
  const L = RES, W = L * CAR_WIDTH, pad = 4;
  const cv = document.createElement('canvas');
  cv.width = L + pad * 2;
  cv.height = W + pad * 2;
  const c = cv.getContext('2d')!;
  c.translate(cv.width / 2, cv.height / 2);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const line = L * 0.025;
  const dark = shade(color, 0.55);
  const shape = (pts: [number, number][], fill: string, stroke: string, mirror = true) => {
    c.beginPath();
    const all = mirror ? [...pts, ...pts.slice().reverse().map(([x, y]) => [x, -y] as [number, number])] : pts;
    all.forEach(([x, y], i) => (i ? c.lineTo(x * L, y * W) : c.moveTo(x * L, y * W)));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = stroke;
    c.stroke();
  };
  const tyre = (x: number, y: number, len: number, wid: number) => {
    c.beginPath();
    c.roundRect((x - len / 2) * L, (y - wid / 2) * W, len * L, wid * W, wid * W * 0.35);
    c.fillStyle = '#262626';
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = '#0d0d0d';
    c.stroke();
  };
  // suspension arms (thin dark lines to the wheels)
  c.strokeStyle = '#1a1a1a';
  c.lineWidth = line * 1.1;
  for (const [x, y] of [[0.27, 0.36], [-0.3, 0.36]]) {
    for (const sy of [1, -1]) {
      c.beginPath();
      c.moveTo(x * L, 0);
      c.lineTo(x * L, sy * y * W);
      c.stroke();
    }
  }
  // exposed wheels: thinner at the front, fatter at the back
  for (const sy of [1, -1]) {
    tyre(0.27, sy * 0.36, 0.15, 0.24);
    tyre(-0.3, sy * 0.37, 0.17, 0.27);
  }
  // rear wing (wide) and front wing (full width, team colour end plates)
  shape([[-0.5, 0.42], [-0.39, 0.42], [-0.39, 0.0]], dark, '#111');
  shape([[0.5, 0.0], [0.5, 0.47], [0.43, 0.47], [0.4, 0.2], [0.4, 0.0]], dark, '#111');
  // body: long thin nose, cockpit, sidepods, engine cover tapering to the back
  shape(
    [
      [0.49, 0.0], [0.47, 0.06], [0.2, 0.09], [0.12, 0.13], [0.06, 0.26], [-0.12, 0.3], [-0.24, 0.24],
      [-0.36, 0.12], [-0.43, 0.08], [-0.43, 0.0],
    ],
    color,
    dark,
  );
  // light stripe along the car (Kenney-style highlight)
  c.beginPath();
  c.moveTo(0.44 * L, 0);
  c.lineTo(0.14 * L, 0);
  c.moveTo(-0.16 * L, 0);
  c.lineTo(-0.38 * L, 0);
  c.strokeStyle = shade(color, 1.5);
  c.lineWidth = W * 0.07;
  c.stroke();
  // cockpit, halo and helmet
  c.beginPath();
  c.ellipse(-0.01 * L, 0, 0.1 * L, 0.11 * W, 0, 0, Math.PI * 2);
  c.fillStyle = '#151515';
  c.fill();
  c.beginPath();
  c.arc(-0.03 * L, 0, 0.085 * W, 0, Math.PI * 2);
  c.fillStyle = '#ffd200';
  c.fill();
  c.lineWidth = line * 0.8;
  c.strokeStyle = '#111';
  c.stroke();
  // halo: a dark arc in front of the helmet
  c.strokeStyle = '#3a3a3a';
  c.lineWidth = line * 1.2;
  c.beginPath();
  c.ellipse(-0.01 * L, 0, 0.09 * L, 0.13 * W, 0, -Math.PI * 0.55, Math.PI * 0.55);
  c.stroke();
  cache.set(color, cv);
  return cv;
}

/** Draw the car at (x, y), nose along `angle` (radians), `L` px long. Returns the car width (px). */
export function drawF1(c: CanvasRenderingContext2D, x: number, y: number, angle: number, L: number, color: string, shadow = true): number {
  const s = sprite(color);
  const k = L / RES;
  const w = s.width * k, h = s.height * k;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  if (shadow) {
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.beginPath();
    c.ellipse(L * 0.04, L * 0.05, L * 0.5, L * CAR_WIDTH * 0.5, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.drawImage(s, -w / 2, -h / 2, w, h);
  c.restore();
  return L * CAR_WIDTH;
}

/**
 * The golden car (like the yellow jersey): a sleeker shape in gold with a shine moving across it,
 * a pulsing golden glow, sparkles behind it, black carbon wings with gold end plates and a glowing
 * LED strip on the rear wing. Animated, so drawn fresh every frame (there is only one).
 */
export function drawGolden(c: CanvasRenderingContext2D, x: number, y: number, angle: number, L: number, now: number, shadow = true): number {
  const t = now / 1000;
  const W = L * CAR_WIDTH;
  const line = L * 0.022;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.lineJoin = 'round';
  const pulse = 0.55 + 0.45 * Math.sin(t * 3);
  // golden glow around the car
  const aura = c.createRadialGradient(0, 0, L * 0.1, 0, 0, L * 0.75);
  aura.addColorStop(0, `rgba(255,214,70,${0.5 * pulse})`);
  aura.addColorStop(1, 'rgba(255,214,70,0)');
  c.fillStyle = aura;
  c.beginPath();
  c.ellipse(0, 0, L * 0.78, L * 0.5, 0, 0, Math.PI * 2);
  c.fill();
  if (shadow) {
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.beginPath();
    c.ellipse(L * 0.04, L * 0.05, L * 0.5, W * 0.5, 0, 0, Math.PI * 2);
    c.fill();
  }
  // sparkles trailing behind
  for (let i = 0; i < 7; i++) {
    const ph = (t * 1.6 + i / 7) % 1;
    const sx = (-0.5 - ph * 0.9) * L, sy = Math.sin(i * 2.3 + t) * W * 0.5;
    const r = L * 0.035 * (1 - ph);
    c.fillStyle = `rgba(255,236,150,${1 - ph})`;
    c.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, rr = k % 2 ? r * 0.35 : r;
      c.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
    }
    c.fill();
  }
  const path = (pts: [number, number][]) => {
    c.beginPath();
    const all = [...pts, ...pts.slice().reverse().map(([a, b]) => [a, -b] as [number, number])];
    all.forEach(([a, b], i) => (i ? c.lineTo(a * L, b * W) : c.moveTo(a * L, b * W)));
    c.closePath();
  };
  const shape = (pts: [number, number][], fill: string | CanvasGradient, stroke: string) => {
    path(pts);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = stroke;
    c.stroke();
  };
  // wheels with gold rims
  for (const sy of [1, -1])
    for (const [tx, ty, tl, tw] of [
      [0.28, 0.36, 0.15, 0.23],
      [-0.3, 0.37, 0.17, 0.27],
    ]) {
      c.beginPath();
      c.roundRect((tx - tl / 2) * L, (sy * ty - tw / 2) * W, tl * L, tw * W, tw * W * 0.35);
      c.fillStyle = '#1c1c1c';
      c.fill();
      c.fillStyle = '#e8b923';
      c.fillRect((tx - 0.012) * L, (sy * ty - tw * 0.42) * W, 0.024 * L, tw * 0.84 * W);
    }
  // carbon wings with gold end plates, glowing LED strip on the rear wing
  shape([[-0.52, 0.44], [-0.4, 0.44], [-0.4, 0.0]], '#141414', '#000');
  c.fillStyle = '#ffd34d';
  c.fillRect(-0.52 * L, -0.44 * W, 0.12 * L, 0.06 * W);
  c.fillRect(-0.52 * L, 0.38 * W, 0.12 * L, 0.06 * W);
  c.save();
  c.shadowColor = '#ffe36b';
  c.shadowBlur = L * 0.08 * pulse;
  c.fillStyle = '#fff1a8';
  c.fillRect(-0.5 * L, -0.36 * W, 0.025 * L, 0.72 * W);
  c.restore();
  shape([[0.52, 0.0], [0.52, 0.48], [0.45, 0.48], [0.41, 0.18], [0.41, 0.0]], '#141414', '#000');
  c.fillStyle = '#ffd34d';
  c.fillRect(0.45 * L, -0.48 * W, 0.07 * L, 0.07 * W);
  c.fillRect(0.45 * L, 0.41 * W, 0.07 * L, 0.07 * W);
  // gold body: longer, slimmer nose, sculpted sidepods
  const body: [number, number][] = [[0.51, 0.0], [0.48, 0.05], [0.22, 0.075], [0.13, 0.12], [0.07, 0.27], [-0.1, 0.3], [-0.22, 0.22], [-0.37, 0.09], [-0.45, 0.06], [-0.45, 0.0]];
  const gold = c.createLinearGradient(0, -W * 0.3, 0, W * 0.3);
  gold.addColorStop(0, '#fff4b8');
  gold.addColorStop(0.35, '#ffd23f');
  gold.addColorStop(0.7, '#d99a12');
  gold.addColorStop(1, '#8a5a00');
  shape(body, gold, '#6b4300');
  // a shine moving across the body
  c.save();
  path(body);
  c.clip();
  const sx = (((t * 0.6) % 1.6) - 0.6) * L * 1.2;
  const sh = c.createLinearGradient(sx - L * 0.12, 0, sx + L * 0.12, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0)');
  sh.addColorStop(0.5, 'rgba(255,255,255,0.85)');
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sh;
  c.fillRect(-L, -W, L * 2, W * 2);
  c.restore();
  // black sidepod inlets and carbon stripes
  c.fillStyle = '#1a1a1a';
  for (const sy of [1, -1]) {
    c.beginPath();
    c.moveTo(0.07 * L, sy * 0.2 * W);
    c.lineTo(0.02 * L, sy * 0.27 * W);
    c.lineTo(-0.04 * L, sy * 0.2 * W);
    c.closePath();
    c.fill();
  }
  c.fillRect(-0.4 * L, -0.025 * W, 0.28 * L, 0.05 * W);
  c.fillRect(0.14 * L, -0.02 * W, 0.34 * L, 0.04 * W);
  // star on the engine cover
  c.save();
  c.translate(-0.27 * L, 0);
  c.fillStyle = '#fff';
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 0.025 * L : 0.06 * L;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
  c.fill();
  c.lineWidth = line * 0.6;
  c.strokeStyle = '#6b4300';
  c.stroke();
  c.restore();
  // cockpit, golden halo, white helmet
  c.beginPath();
  c.ellipse(-0.01 * L, 0, 0.1 * L, 0.105 * W, 0, 0, Math.PI * 2);
  c.fillStyle = '#111';
  c.fill();
  c.strokeStyle = '#e8b923';
  c.lineWidth = line * 1.2;
  c.beginPath();
  c.ellipse(-0.01 * L, 0, 0.09 * L, 0.13 * W, 0, -Math.PI * 0.55, Math.PI * 0.55);
  c.stroke();
  c.beginPath();
  c.arc(-0.03 * L, 0, 0.085 * W, 0, Math.PI * 2);
  c.fillStyle = '#fff';
  c.fill();
  c.strokeStyle = '#d99a12';
  c.stroke();
  c.restore();
  return W;
}
