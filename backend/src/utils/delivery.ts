import { env } from '../config/env';
import { GeoCache } from '../models/GeoCache';
import { HttpError } from './HttpError';

export const MAX_DELIVERY_METERS = 2200;

// Tarifa por distancia real por carretera; null = fuera de cobertura
export function deliveryFee(meters: number): number | null {
  if (meters <= 200) return 2;
  if (meters <= 800) return 3;
  if (meters <= 1200) return 5;
  if (meters <= MAX_DELIVERY_METERS) return 6;
  return null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Nominatim permite como máximo 1 consulta por segundo: las peticiones se encolan
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;
function throttled<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = Math.max(0, lastCall + 1100 - Date.now());
    if (wait) await sleep(wait);
    lastCall = Date.now();
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = await GeoCache.findOne({ key });
  if (hit) return hit.data as T;
  const data = await load();
  await GeoCache.updateOne({ key }, { $set: { data, createdAt: new Date() } }, { upsert: true });
  return data;
}

export interface Place {
  lat: number;
  lng: number;
  displayName: string;
}

export function geocode(address: string): Promise<Place> {
  const key = `geo:${address.toLowerCase().replace(/\s+/g, ' ').trim()}`;
  return cached(key, () =>
    throttled(async () => {
      const params = new URLSearchParams({ format: 'jsonv2', limit: '1', countrycodes: 'pe', q: address });
      if (env.restaurantLat !== undefined && env.restaurantLng !== undefined) {
        // Prioriza resultados cercanos al restaurante (sin excluir los demás)
        const { restaurantLat: a, restaurantLng: o } = env;
        params.set('viewbox', `${o - 0.1},${a + 0.1},${o + 0.1},${a - 0.1}`);
      }
      let response: Response;
      try {
        response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
          headers: { 'User-Agent': env.nominatimUserAgent, 'Accept-Language': 'es' },
          signal: AbortSignal.timeout(8000),
        });
      } catch {
        throw new HttpError(503, 'No se pudo consultar el mapa. Intenta de nuevo.', 'GEOCODER_UNAVAILABLE');
      }
      if (!response.ok) throw new HttpError(503, 'No se pudo consultar el mapa. Intenta de nuevo.', 'GEOCODER_UNAVAILABLE');
      const results = (await response.json()) as { lat: string; lon: string; display_name: string }[];
      if (!results.length) {
        throw new HttpError(404, 'No encontramos esa dirección. Revisa el texto o mueve el pin en el mapa.', 'ADDRESS_NOT_FOUND');
      }
      return { lat: Number(results[0].lat), lng: Number(results[0].lon), displayName: results[0].display_name };
    }),
  );
}

// Distancia real por carretera, en metros, desde el restaurante (OSRM)
export function routeDistance(lat: number, lng: number): Promise<number> {
  if (env.restaurantLat === undefined || env.restaurantLng === undefined) {
    throw new HttpError(503, 'El delivery no está configurado', 'DELIVERY_NOT_CONFIGURED');
  }
  const { restaurantLat: oLat, restaurantLng: oLng } = env;
  const key = `route:${oLat},${oLng}>${lat.toFixed(5)},${lng.toFixed(5)}`;
  return cached(key, async () => {
    let response: Response;
    try {
      response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${oLng},${oLat};${lng},${lat}?overview=false`,
        { signal: AbortSignal.timeout(8000) },
      );
    } catch {
      throw new HttpError(503, 'No se pudo calcular la ruta. Intenta de nuevo.', 'ROUTING_UNAVAILABLE');
    }
    const body = (await response.json().catch(() => null)) as { code?: string; routes?: { distance: number }[] } | null;
    if (!response.ok || body?.code !== 'Ok' || !body.routes?.length) {
      throw new HttpError(503, 'No se pudo calcular la ruta a esa ubicación.', 'ROUTING_UNAVAILABLE');
    }
    return Math.round(body.routes[0].distance);
  });
}

export interface Quote extends Place {
  distanceMeters: number;
  fee: number;
}

// Cotiza por coordenadas (pin del mapa) o por dirección escrita
export async function quote(input: { address?: string; lat?: number; lng?: number }): Promise<Quote> {
  let place: Place;
  if (input.lat !== undefined && input.lng !== undefined) {
    place = { lat: input.lat, lng: input.lng, displayName: input.address ?? '' };
  } else {
    place = await geocode(input.address!);
  }
  const distanceMeters = await routeDistance(place.lat, place.lng);
  const fee = deliveryFee(distanceMeters);
  if (fee === null) {
    throw new HttpError(
      422,
      `Tu dirección está a ${(distanceMeters / 1000).toFixed(1)} km por carretera y solo hacemos delivery hasta ${MAX_DELIVERY_METERS / 1000} km. Puedes recoger tu pedido en el local.`,
      'DELIVERY_OUT_OF_RANGE',
    );
  }
  return { ...place, distanceMeters, fee };
}
