/**
 * The safety car: a GT sports car seen from above (long bonnet, cabin further back, wide wheel
 * arches, rear wing, light bar on the roof). Two looks like in F1, taking turns race by race:
 * silver with red stripes, or green with lime stripes. No logos.
 * Drawn around (x, y) with the nose along `angle`; `L` is the car length in px.
 */
import { shade } from './f1car';

export type ScLook = 'silver' | 'green';

const LOOKS: Record<ScLook, { body: string; stripe: string }> = {
  silver: { body: '#c9cdd2', stripe: '#e10600' },
  green: { body: '#0f6b45', stripe: '#c8e600' },
};

/** Width : length of the safety car (wider than an F1 car's body, so it stands out). */
export const SC_WIDTH = 0.46;

export function drawSafetyCar(c: CanvasRenderingContext2D, x: number, y: number, angle: number, L: number, look: ScLook, now: number): void {
  const { body, stripe } = LOOKS[look];
  const W = L * SC_WIDTH;
  const line = Math.max(0.6, L * 0.025);
  const dark = shade(body, 0.5);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.lineJoin = 'round';
  // shadow
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath();
  c.ellipse(L * 0.04, L * 0.05, L * 0.52, W * 0.55, 0, 0, Math.PI * 2);
  c.fill();
  // wheels just showing at the sides
  c.fillStyle = '#1b1b1b';
  for (const wx of [0.28, -0.3]) for (const s of [-1, 1]) c.fillRect(wx * L - L * 0.08, s * W * 0.5 - (s > 0 ? W * 0.12 : 0), L * 0.16, W * 0.12);
  // body: rounded nose, wide arches, square-ish tail
  c.beginPath();
  c.moveTo(0.5 * L, -0.28 * W);
  c.quadraticCurveTo(0.53 * L, 0, 0.5 * L, 0.28 * W);
  c.quadraticCurveTo(0.44 * L, 0.46 * W, 0.3 * L, 0.48 * W); // front arch
  c.lineTo(0.12 * L, 0.42 * W);
  c.lineTo(-0.18 * L, 0.44 * W);
  c.quadraticCurveTo(-0.3 * L, 0.5 * W, -0.42 * L, 0.46 * W); // rear arch
  c.quadraticCurveTo(-0.5 * L, 0.42 * W, -0.5 * L, 0.3 * W);
  c.lineTo(-0.5 * L, -0.3 * W);
  c.quadraticCurveTo(-0.5 * L, -0.42 * W, -0.42 * L, -0.46 * W);
  c.quadraticCurveTo(-0.3 * L, -0.5 * W, -0.18 * L, -0.44 * W);
  c.lineTo(0.12 * L, -0.42 * W);
  c.lineTo(0.3 * L, -0.48 * W);
  c.quadraticCurveTo(0.44 * L, -0.46 * W, 0.5 * L, -0.28 * W);
  c.closePath();
  c.fillStyle = body;
  c.fill();
  c.lineWidth = line;
  c.strokeStyle = dark;
  c.stroke();
  // racing stripes over the bonnet, roof and boot
  c.fillStyle = stripe;
  c.fillRect(-0.5 * L, -0.11 * W, L, 0.07 * W);
  c.fillRect(-0.5 * L, 0.04 * W, L, 0.07 * W);
  // cabin: windscreen, roof, rear window
  c.fillStyle = '#1d2733';
  c.beginPath();
  c.moveTo(0.1 * L, -0.33 * W);
  c.lineTo(0.18 * L, -0.2 * W);
  c.lineTo(0.18 * L, 0.2 * W);
  c.lineTo(0.1 * L, 0.33 * W);
  c.lineTo(-0.24 * L, 0.33 * W);
  c.lineTo(-0.3 * L, 0.22 * W);
  c.lineTo(-0.3 * L, -0.22 * W);
  c.lineTo(-0.24 * L, -0.33 * W);
  c.closePath();
  c.fill();
  c.fillStyle = body;
  c.fillRect(-0.18 * L, -0.27 * W, 0.26 * L, 0.54 * W); // roof
  c.fillStyle = stripe;
  c.fillRect(-0.18 * L, -0.11 * W, 0.26 * L, 0.07 * W);
  c.fillRect(-0.18 * L, 0.04 * W, 0.26 * L, 0.07 * W);
  // light bar on the roof: orange lamps flashing in turn
  const on = Math.floor(now / 250) % 2 === 0;
  c.fillStyle = '#222';
  c.fillRect(-0.06 * L, -0.3 * W, 0.08 * L, 0.6 * W);
  const lamp = (yy: number, lit: boolean) => {
    c.fillStyle = lit ? '#ffb000' : '#7a4e00';
    c.fillRect(-0.05 * L, yy * W, 0.06 * L, 0.2 * W);
    if (lit) {
      c.fillStyle = 'rgba(255,176,0,0.35)';
      c.beginPath();
      c.arc(-0.02 * L, (yy + 0.1) * W, W * 0.32, 0, Math.PI * 2);
      c.fill();
    }
  };
  lamp(-0.27, on);
  lamp(0.07, !on);
  // rear wing
  c.fillStyle = '#1b1b1b';
  c.fillRect(-0.5 * L, -0.44 * W, 0.07 * L, 0.88 * W);
  // headlights
  c.fillStyle = '#fff6c8';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(0.46 * L, s * 0.3 * W, 0.035 * L, 0.06 * W, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}
