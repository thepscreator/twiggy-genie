// Delivery time and opening hours.
import { cityCentre, haversineKm } from "./geo";

const KM_PER_MIN = 0.4; // about 24 km/h in city traffic
const DEFAULT_KM = 5; // when we do not know where the user is

type Place = { lat: number | null; lng: number | null; city: string };

export function userPoint(u: Place) {
  if (u.lat !== null && u.lng !== null) return { lat: u.lat, lng: u.lng };
  return cityCentre(u.city);
}

/** ETA = time to cook + time to travel from the restaurant to the user. */
export function etaMinutes(prepMin: number, restaurant: { lat: number; lng: number }, user: Place) {
  const point = userPoint(user);
  const km = point ? haversineKm(restaurant, point) : DEFAULT_KM;
  return Math.round(prepMin + km / KM_PER_MIN);
}

/** Open flag from the dataset, plus opening hours (Indian time) when it has them. */
export function isOpenNow(
  r: { isOpen: boolean; opensAt: string | null; closesAt: string | null },
  now = new Date(),
) {
  if (!r.isOpen) return false;
  if (!r.opensAt || !r.closesAt) return true;
  const toMin = (s: string) => Number(s.split(":")[0]) * 60 + Number(s.split(":")[1] ?? 0);
  const ist = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;
  const open = toMin(r.opensAt), close = toMin(r.closesAt);
  return open <= close ? ist >= open && ist < close : ist >= open || ist < close; // past midnight
}
