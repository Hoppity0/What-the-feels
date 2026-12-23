import { CORES } from './feelings';

/**
 * Pure geometry for the wheel. Radii are fractions of the wheel's radius, angles are
 * degrees with 0 at three o'clock. Opening a feeling gives it more of the circle and
 * squeezes its neighbours, so every word stays horizontal and big enough to tap.
 */
export type Open = { core?: string; mid?: string };
export type Seg = {
  id: string; depth: 0 | 1 | 2;
  a0: number; a1: number; r0: number; r1: number;
  /** 0 to 1. Labels fade out when a segment gets too thin to hold them. */
  label: number;
  /** 0 is resting, 1 is on the current path. */
  active: number;
  dim: number;
  /** Where the label sits, as an angle. Usually the middle of the slice. */
  at: number;
};

export const HUB = 0.23;
const CORE_SPAN = [240, 300];
const MID_SPAN = 134;

/** How far out the slices that aren't open reach. */
const FULL = 0.94;

const RINGS = [
  [0.26, 1],
  [0.26, 0.54, 1],
  [0.26, 0.47, 0.73, 1],
];

export function layout(open: Open, include: Set<string> = new Set()): Map<string, Seg> {
  const out = new Map<string, Seg>();
  const depth = open.mid ? 2 : open.core ? 1 : 0;
  const rings = RINGS[depth];
  const n = CORES.length;
  const openIndex = CORES.findIndex((c) => c.id === open.core);
  const openSpan = depth === 0 ? 360 / n : CORE_SPAN[depth - 1];
  const otherSpan = depth === 0 ? 360 / n : (360 - openSpan) / (n - 1);

  // Whatever is open is centred at the top.
  let start = -90 - 360 / n / 2;
  if (openIndex >= 0) {
    let lead = openSpan / 2;
    const mids = CORES[openIndex].children;
    const mi = mids.findIndex((m) => m.id === open.mid);
    if (mi >= 0) lead = ((openSpan - MID_SPAN) / (mids.length - 1)) * mi + MID_SPAN / 2;
    start = -90 - lead - openIndex * otherSpan;
  }

  let a = start;
  CORES.forEach((core, i) => {
    const isOpen = i === openIndex;
    const span = isOpen ? openSpan : otherSpan;
    const seg: Seg = {
      // An open core keeps its name at the top, under the word it leads to.
      at: isOpen ? -90 : a + span / 2,
      // Closed cores stay taller than the open one, so the wheel still reads as a circle.
      id: core.id, depth: 0, a0: a, a1: a + span, r0: rings[0], r1: isOpen || depth === 0 ? rings[1] : FULL,
      label: depth === 0 || isOpen ? 1 : 0, active: isOpen ? 1 : 0, dim: depth > 0 && !isOpen ? 1 : 0,
    };
    out.set(core.id, seg);
    a += span;
    if (!isOpen && !include.has(core.id)) return;

    let b = seg.a0;
    core.children.forEach((mid) => {
      const midOpen = isOpen && mid.id === open.mid;
      const midSpan = !isOpen || depth < 2 ? span / core.children.length
        : midOpen ? MID_SPAN : (span - MID_SPAN) / (core.children.length - 1);
      const m: Seg = {
        at: b + midSpan / 2, id: mid.id, depth: 1, a0: b, a1: b + midSpan,
        r0: seg.r1, r1: !isOpen ? seg.r1 : depth === 2 && !midOpen ? FULL : rings[2],
        label: isOpen ? 1 : 0, active: midOpen ? 1 : 0, dim: depth === 2 && !midOpen ? 1 : 0,
      };
      out.set(mid.id, m);
      b += midSpan;
      if (!midOpen && !include.has(mid.id)) return;

      const each = midSpan / mid.children.length;
      mid.children.forEach((leaf, k) => {
        out.set(leaf.id, {
          at: m.a0 + each * (k + 0.5) + (1 - k) * 4 /* lean in towards the wide part */, id: leaf.id, depth: 2, a0: m.a0 + each * k, a1: m.a0 + each * (k + 1),
          r0: m.r1, r1: midOpen ? rings[3] : m.r1, label: midOpen ? 1 : 0, active: 0, dim: 0,
        });
      });
    });
  });
  return out;
}

const lerp = (x: number, y: number, t: number) => x + (y - x) * t;

/** Prepares a smooth move between two states, turning the shorter way round. */
export function transition(from: Open, to: Open): (t: number) => Seg[] {
  const include = new Set([from.core, from.mid, to.core, to.mid].filter(Boolean) as string[]);
  const A = layout(from, include);
  const B = layout(to, include);
  const pivot = to.core ?? from.core ?? CORES[0].id;
  const mid = (s: Seg) => (s.a0 + s.a1) / 2;
  const turn = Math.round((mid(A.get(pivot)!) - mid(B.get(pivot)!)) / 360) * 360;

  return (t) =>
    [...B.values()].map((b) => {
      const s = A.get(b.id)!;
      return {
        id: b.id, depth: b.depth,
        a0: lerp(s.a0, b.a0 + turn, t), a1: lerp(s.a1, b.a1 + turn, t),
        at: lerp(s.at, b.at + turn, t),
        r0: lerp(s.r0, b.r0, t), r1: lerp(s.r1, b.r1, t),
        label: lerp(s.label, b.label, t), active: lerp(s.active, b.active, t), dim: lerp(s.dim, b.dim, t),
      };
    }).filter((s) => s.r1 - s.r0 > 0.004);
}

/** Turns a touch into the feeling under it, or 'hub' for the middle. */
export function hit(x: number, y: number, radius: number, segs: Iterable<Seg>): string | undefined {
  const dx = x - radius;
  const dy = y - radius;
  const r = Math.hypot(dx, dy) / radius;
  if (r < HUB + 0.02) return 'hub';
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  for (const s of segs) {
    if (r < s.r0 || r > s.r1) continue;
    const rel = (((deg - s.a0) % 360) + 360) % 360;
    if (rel < s.a1 - s.a0) return s.id;
  }
  return undefined;
}

/** A soft-cornered slice. The matching stroke (width = 2 * soft) rounds the corners. */
export function slicePath(s: Seg, radius: number, soft = 5, gap = 2.5): string {
  const inset = soft + gap / 2;
  const r0 = s.r0 * radius + inset;
  const r1 = Math.max(r0 + 0.5, s.r1 * radius - inset);
  const rad = Math.PI / 180;
  const middle = ((s.a0 + s.a1) / 2) * rad;
  const half = ((s.a1 - s.a0) / 2) * rad;
  const h0 = Math.max(0.002, half - Math.asin(Math.min(0.99, inset / r0)));
  const h1 = Math.max(0.002, half - Math.asin(Math.min(0.99, inset / r1)));
  const p = (r: number, a: number) => `${(radius + r * Math.cos(a)).toFixed(2)} ${(radius + r * Math.sin(a)).toFixed(2)}`;
  return `M${p(r0, middle - h0)}L${p(r1, middle - h1)}A${r1.toFixed(2)} ${r1.toFixed(2)} 0 ${h1 * 2 > Math.PI ? 1 : 0} 1 ${p(r1, middle + h1)}L${p(r0, middle + h0)}A${r0.toFixed(2)} ${r0.toFixed(2)} 0 ${h0 * 2 > Math.PI ? 1 : 0} 0 ${p(r0, middle - h0)}Z`;
}

export function labelAt(s: Seg, radius: number) {
  const a = (s.at * Math.PI) / 180;
  const r = ((s.r0 + s.r1) / 2) * radius;
  return { x: radius + r * Math.cos(a), y: radius + r * Math.sin(a) };
}
