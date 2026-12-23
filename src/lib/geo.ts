// Distance and city helpers. City centres are filled from the dataset at seed time
// (average of restaurant coordinates per city), so eval users get a sensible location.
import centres from "../../data/city-centres.json";

const CENTRES = centres as Record<string, { lat: number; lng: number }>;

export function cityCentre(city: string) {
  return CENTRES[city.trim().toLowerCase()] ?? null;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
