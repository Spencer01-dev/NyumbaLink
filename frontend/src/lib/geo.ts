export type LatLng = [number, number];
export type Route = { coords: LatLng[]; km: number; minutes: number | null; straight: boolean };
export type PoiKind = "schools" | "churches" | "health" | "shops" | "banks";
export type Poi = { id: string; lat: number; lng: number; name: string; kind: PoiKind };

export const POI_KINDS: Record<PoiKind, { label: string; emoji: string; filters: string[] }> = {
  schools: { label: "Schools", emoji: "🏫", filters: ['["amenity"~"^(school|kindergarten|college|university)$"]'] },
  churches: { label: "Churches", emoji: "⛪", filters: ['["amenity"="place_of_worship"]'] },
  health: { label: "Health", emoji: "🏥", filters: ['["amenity"~"^(hospital|clinic|doctors|pharmacy)$"]'] },
  shops: { label: "Shops & markets", emoji: "🛒", filters: ['["amenity"="marketplace"]', '["shop"~"^(supermarket|convenience)$"]'] },
  banks: { label: "Banks & fuel", emoji: "⛽", filters: ['["amenity"~"^(bank|fuel)$"]'] },
};

// Approximate town centres, used only for listings without their own coordinates.
export const TOWNS: Record<string, LatLng> = {
  Kiirua: [0.1198, 37.5591], "Meru Town": [0.047, 37.65], Nkubu: [-0.065, 37.665], Maua: [0.233, 37.94], Timau: [0.087, 37.24],
};

// Exact coordinates when the landlord gave them; otherwise a spot near the town, marked approximate.
export function pointFor(p: any): { pos: LatLng; approx: boolean } {
  const lat = Number(p.latitude), lng = Number(p.longitude);
  if (p.latitude != null && p.longitude != null && Number.isFinite(lat) && Number.isFinite(lng)) {
    return { pos: [lat, lng], approx: false };
  }
  const base = TOWNS[p.locations?.estate] || TOWNS[p.locations?.town] || TOWNS["Meru Town"];
  let h = 0;
  for (const c of String(p.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const angle = ((h % 360) * Math.PI) / 180, r = 0.0012 + ((h >>> 8) % 5) * 0.0004;
  return { pos: [base[0] + r * Math.sin(angle), base[1] + r * Math.cos(angle)], approx: true };
}

export function distanceKm(a: LatLng, b: LatLng) {
  const R = 6371, rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Road route from OpenStreetMap data. Falls back to a straight line if the service is unavailable.
export async function drivingRoute(from: LatLng, to: LatLng): Promise<Route> {
  const straight: Route = { coords: [from, to], km: distanceKm(from, to), minutes: null, straight: true };
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`;
    const r = await fetch(url);
    const j = await r.json();
    const route = j.routes?.[0];
    if (!r.ok || !route) return straight;
    return {
      coords: route.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng] as LatLng),
      km: route.distance / 1000, minutes: route.duration / 60, straight: false,
    };
  } catch {
    return straight;
  }
}

export function mapsLink(to: LatLng, from: LatLng | null, mode: "walking" | "driving") {
  const origin = from ? `&origin=${from[0]},${from[1]}` : "";
  return `https://www.google.com/maps/dir/?api=1&destination=${to[0]},${to[1]}${origin}&travelmode=${mode}`;
}

function classify(t: any): PoiKind | null {
  const a = t.amenity, s = t.shop;
  if (["school", "kindergarten", "college", "university"].includes(a)) return "schools";
  if (a === "place_of_worship") return "churches";
  if (["hospital", "clinic", "doctors", "pharmacy"].includes(a)) return "health";
  if (a === "marketplace" || ["supermarket", "convenience"].includes(s)) return "shops";
  if (a === "bank" || a === "fuel") return "banks";
  return null;
}

// Named places inside the visible map area, from OpenStreetMap.
export async function fetchPois(kinds: PoiKind[], b: { south: number; west: number; north: number; east: number }): Promise<Poi[]> {
  const box = `(${b.south},${b.west},${b.north},${b.east})`;
  const statements = kinds.flatMap(k => POI_KINDS[k].filters.map(f => `nwr${f}${box};`)).join("");
  const query = `[out:json][timeout:20];(${statements});out center 300;`;
  const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: query }) });
  if (!r.ok) throw new Error("Places service unavailable");
  const j = await r.json();
  const found = new Map<string, Poi>();
  for (const el of j.elements || []) {
    const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon, name = el.tags?.name;
    const kind = classify(el.tags || {});
    if (!kind || !name || lat == null || lng == null) continue;
    const id = `${el.type}${el.id}`;
    found.set(id, { id, lat, lng, name, kind });
  }
  return [...found.values()];
}

export function captureHere(): Promise<{ lat: number; lng: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This browser cannot share its location."));
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      () => reject(new Error("Location was not shared. Allow location access in your browser and try again.")),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  });
}
