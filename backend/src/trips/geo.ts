export type LatLng = [number, number]; // [latitude, longitude]

/** A polyline with its cumulative distance (km) at every point. */
export type GeoPath = { points: LatLng[]; cumKm: number[]; totalKm: number };

const R = 6371; // earth radius in km
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function buildPath(points: LatLng[]): GeoPath {
  const cumKm = [0];
  for (let i = 1; i < points.length; i++) cumKm.push(cumKm[i - 1] + haversineKm(points[i - 1], points[i]));
  return { points, cumKm, totalKm: cumKm[cumKm.length - 1] };
}

/** Position, and heading in degrees (0 = north), after `fraction` (0..1) of the path. */
export function pointAt(path: GeoPath, fraction: number): { position: LatLng; heading: number } {
  const f = Math.min(1, Math.max(0, fraction));
  const target = f * path.totalKm;
  let i = 1;
  while (i < path.points.length - 1 && path.cumKm[i] < target) i++;
  const a = path.points[i - 1];
  const b = path.points[i];
  const segment = path.cumKm[i] - path.cumKm[i - 1];
  const t = segment > 0 ? (target - path.cumKm[i - 1]) / segment : 0;
  const position: LatLng = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0]));
  const x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
  const heading = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
  return { position, heading };
}

/** Progress (0..1) of a GPS position along the path (projection on the nearest segment). */
export function progressOf(path: GeoPath, position: LatLng): number {
  if (path.totalKm === 0 || path.points.length < 2) return 0;
  // small distances: a flat map around the position is accurate enough
  const kx = Math.cos(rad(position[0]));
  const flat = (p: LatLng): [number, number] => [(p[1] - position[1]) * kx, p[0] - position[0]];
  let bestDist = Infinity;
  let bestKm = 0;
  for (let i = 1; i < path.points.length; i++) {
    const [ax, ay] = flat(path.points[i - 1]);
    const [bx, by] = flat(path.points[i]);
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    // the position is the origin (0, 0) of the flat map
    const t = len2 > 0 ? Math.min(1, Math.max(0, (-ax * dx - ay * dy) / len2)) : 0;
    const px = ax + dx * t;
    const py = ay + dy * t;
    const dist = px * px + py * py;
    if (dist < bestDist) {
      bestDist = dist;
      bestKm = path.cumKm[i - 1] + t * (path.cumKm[i] - path.cumKm[i - 1]);
    }
  }
  return Math.min(1, bestKm / path.totalKm);
}

/** Keeps at most `max` points (always the first and the last) to send the line to the browser. */
export function simplify(points: LatLng[], max = 300): LatLng[] {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  const out: LatLng[] = [];
  for (let i = 0; i < max - 1; i++) out.push(points[Math.round(i * step)]);
  out.push(points[points.length - 1]);
  return out;
}