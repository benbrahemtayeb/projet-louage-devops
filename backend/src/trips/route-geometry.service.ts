import { Injectable, Logger } from '@nestjs/common';
import { buildPath, GeoPath, LatLng } from './geo';

type Station = { id: number; latitude: number; longitude: number };

/**
 * Gives the road shape between two stations so that a simulated louage follows the road
 * instead of crossing the sea. The shape comes from the public OSRM server (free, no key)
 * and is cached. If OSRM cannot be reached, a straight line is used.
 */
@Injectable()
export class RouteGeometryService {
  private readonly logger = new Logger(RouteGeometryService.name);
  private cache = new Map<string, { path: GeoPath; road: boolean; at: number }>();

  async pathBetween(from: Station, to: Station): Promise<GeoPath> {
    const key = `${from.id}-${to.id}`;
    const cached = this.cache.get(key);
    // a straight-line fallback is retried after 10 minutes
    if (cached && (cached.road || Date.now() - cached.at < 10 * 60 * 1000)) return cached.path;

    const straight = buildPath([
      [from.latitude, from.longitude],
      [to.latitude, to.longitude],
    ]);
    try {
      const url =
        `https://router.project-osrm.org/route/v1/driving/` +
        `${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`OSRM answered ${res.status}`);
      const data = (await res.json()) as { routes?: { geometry: { coordinates: [number, number][] } }[] };
      const coords = data.routes?.[0]?.geometry?.coordinates;
      if (!coords || coords.length < 2) throw new Error('empty geometry');
      const path = buildPath(coords.map(([lng, lat]) => [lat, lng] as LatLng));
      this.cache.set(key, { path, road: true, at: Date.now() });
      return path;
    } catch (err) {
      this.logger.warn(`Road geometry unavailable (${(err as Error).message}), using a straight line.`);
      this.cache.set(key, { path: straight, road: false, at: Date.now() });
      return straight;
    }
  }
}