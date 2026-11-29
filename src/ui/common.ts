import { getLang, hasKey, t, type StringKey } from '../i18n';
import type { Track, Tyre } from '../sim';

export const TYRE_COLOR: Record<Tyre, string> = { S: '#ff3333', M: '#ffd400', H: '#f4f4f4', W: '#2f8cff' };

export const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]!);

/** Round tyre icon with its letter (letter + colour, not colour alone). */
export const tyreIcon = (k: Tyre, small = false) => `<span class="td${small ? ' sm' : ''}" style="border-color:${TYRE_COLOR[k]}">${k}</span>`;

export const tyreName = (k: Tyre) => t(`tyre${k}`);

/** Translated track description (falls back to the English text in the track data). */
export function trackDesc(track: Track): string {
  const key = `desc_${track.id}` as StringKey;
  return hasKey(key) ? t(key) : track.desc;
}

export function shortName(name: string): string {
  const w = name.trim().split(/\s+/);
  return (w[w.length - 1] || 'DRV').slice(0, 3).toUpperCase();
}

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** English names of the tracks and corners (the track data holds the German names). */
const EN_NAMES: Record<string, string> = {
  Rheinring: 'Rhine Ring', 'Monte Sol': 'Monte Sol', Waldkurs: 'Forest Circuit', Dünenring: 'Dune Ring', Alpenpass: 'Alpine Pass',
  Seeblick: 'Lakeview', Kesselring: 'Bowl Ring', Nebelberg: 'Misty Mountain',
  Bootshaus: 'Boathouse', Brückenschikane: 'Bridge Chicane', Burgruine: 'Castle Ruin', Casino: 'Casino', Dampfkessel: 'Steam Boiler',
  Eichenbogen: 'Oak Curve', Fuchsbau: 'Fox Den', Fuchsloch: 'Fox Hole', Fährkurve: 'Ferry Corner', Gegengerade: 'Back Straight',
  Geisterkurve: 'Ghost Corner', Gletscherblick: 'Glacier View', Gämsenkehre: 'Chamois Hairpin', Haarnadel: 'Hairpin',
  Hafenkurve: 'Harbour Bend', Hafenmole: 'Harbour Pier', Hafentunnel: 'Harbour Tunnel', Hirschsprung: 'Deer Leap',
  Kamelbuckel: 'Camel Hump', Leuchtturm: 'Lighthouse', Lichtung: 'Clearing', Loreley: 'Loreley', Murmeltier: 'Marmot',
  Murmeltierloch: 'Marmot Hole', Nebelwand: 'Fog Wall', Oase: 'Oasis', Oasenbogen: 'Oasis Curve', Sandfalle: 'Sand Trap',
  Sandsturm: 'Sandstorm', Schilfkurve: 'Reed Bend', Schleusenknick: 'Lock Kink', Seglerbucht: "Sailors' Bay",
  'Steilkurve Nord': 'North Banking', 'Steilkurve Süd': 'South Banking', Talblick: 'Valley View', Tannenbogen: 'Pine Curve',
  Teufelsschlucht: "Devil's Gorge", Tunnelausgang: 'Tunnel Exit', Uferweg: 'Shore Path', Ventil: 'Valve', Weinberg: 'Vineyard',
  Zielbogen: 'Finish Curve',
};

/** A track or corner name in the chosen language. */
export const placeName = (name: string): string => (getLang() === 'en' ? (EN_NAMES[name] ?? name) : name);
