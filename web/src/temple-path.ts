// T01 world coordinates (metres, +Z south). Match hall_geometry.py and the
// solid plinths of the GLB, rather than treating the whole hall as a flat disc.
export const visitStops = {
  court: { x: 0, z: 55, pitch: 0.27 },
  entrance: { x: 0, z: 19, pitch: 0.2 },
  hall: { x: 0, z: 5.7, pitch: 0.17 },
  altar: { x: 0, z: -2.25, pitch: 0.09 },
};
export type VisitStop = keyof typeof visitStops;
export type VisitPose = { x: number; z: number; yaw: number; pitch: number };
export const burner = { x: 0, y: 7.78, z: -4.91 };
export const eyeHeight = 1.62;

export function visitFromSearch(search: string): VisitStop | null {
  const id = new URLSearchParams(search).get('walk');
  return id && Object.hasOwn(visitStops, id) ? (id as VisitStop) : null;
}

const body = 0.25;
const terraces = [
  [45.15, 1.7],
  [39.65, 3.42],
  [34.1, 5.2],
];
const stairs = 9 * 0.405;
const pillars = [
  [12, 12.04, 0.52],
  [12, 8.22, 0.57],
  [4, 4.33, 0.83],
].flatMap(([n, r, base]) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) * 2 * Math.PI) / n;
    return { x: r * Math.sin(a), z: r * Math.cos(a), radius: base + body };
  }),
);

export function canVisit(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r > 62) return false;
  const side = Math.min(Math.abs(x), Math.abs(z));
  const along = Math.max(Math.abs(x), Math.abs(z));
  for (const [radius] of terraces) {
    // Rail follows the circular terrace, then turns down each stair flight.
    if (side > 3.75 && Math.abs(r - (radius - 0.35)) < 0.54) return false;
    if (along > radius - 1.05 && along < radius + stairs + 0.38 && Math.abs(side - 4.24) < 0.49) return false;
  }
  if (r > 14) return true;
  // Lacquer screens, except for the open south portal and its two folded leaves.
  if (Math.abs(r - 11.87) < 0.43 && (z < 0 || Math.abs(x) > 1.16)) return false;
  if (z > 10.02 && z < 12.3 && Math.abs(Math.abs(x) - 1.57) < 0.41) return false;
  if (pillars.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < p.radius ** 2)) return false;
  if (Math.abs(x) < 2.85 + body && Math.abs(z + 5.75) < 1.85 + body) return false;
  if (Math.abs(Math.abs(x) - 5.52) < 1.03 + body && Math.abs(z + 2.24) < 0.43 + body) return false;
  return true;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
export function ground(x: number, z: number) {
  const r = Math.hypot(x, z);
  let y = 0;
  // Follow each stair's pitch, avoiding artificial eye bob on the nine risers.
  for (const [radius, top] of terraces) {
    const onStair = Math.min(Math.abs(x), Math.abs(z)) < 4.24;
    const distance = onStair ? Math.max(Math.abs(x), Math.abs(z)) : r;
    if (distance > radius) {
      if (!onStair) return y;
      const progress = clamp((radius + stairs - distance) / stairs);
      const raisedRamp = 0.2 * clamp((1.55 - Math.abs(x)) / 0.3) * clamp(Math.min(progress, 1 - progress) * 10);
      return y + (top - y) * progress + raisedRamp;
    }
    y = top;
  }
  const threshold = z > 0 && Math.abs(x) < 1.57 ? 0.2 * clamp(1 - Math.abs(r - 11.86) / 0.42) : 0;
  return y + 0.68 * clamp((13.72 - r) / 1.18) + threshold;
}

export function advance(p: VisitPose, forward: number, right: number, distance: number) {
  const magnitude = Math.hypot(forward, right);
  if (!magnitude) return;
  // Sweep in short strides and slide along obstacles even after a slow frame.
  const count = Math.max(1, Math.ceil(distance / 0.08));
  const stride = distance / (count * magnitude);
  const dx = (forward * Math.sin(p.yaw) + right * Math.cos(p.yaw)) * stride;
  const dz = (-forward * Math.cos(p.yaw) + right * Math.sin(p.yaw)) * stride;
  for (let i = 0; i < count; i++) {
    if (canVisit(p.x + dx, p.z)) p.x += dx;
    if (canVisit(p.x, p.z + dz)) p.z += dz;
  }
}

export function atAltar(p: VisitPose) {
  const depth = p.z - burner.z;
  const angle = Math.atan2(-p.x, depth);
  const tilt = Math.atan2(burner.y - (ground(p.x, p.z) + eyeHeight), Math.hypot(depth, p.x));
  return (
    depth > 0 &&
    depth <= 4.5 &&
    Math.abs(p.x) <= 1.55 &&
    Math.cos(angle - p.yaw) > 0.93 &&
    Math.abs(tilt - p.pitch) < 0.42
  );
}

export function visitArea(p: VisitPose): VisitStop {
  const r = Math.hypot(p.x, p.z);
  if (r > 11.87) return r < 25 && p.z > 0 && Math.abs(p.x) < 4.24 ? 'entrance' : 'court';
  return atAltar(p) ? 'altar' : 'hall';
}

// Ease down from the hips, pause, then rise without changing the walking pose.
export function bowAmount(progress: number) {
  const t = clamp(Math.min(progress / 0.39, (1 - progress) / 0.46));
  return t * t * (3 - 2 * t);
}
