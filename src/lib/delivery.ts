// Delivery time and whether a restaurant takes orders.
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

/**
 * Only the dataset's is_open flag closes a restaurant, as its README specifies.
 * open_hours are stored but not enforced, so ordering behaves the same at any time of day.
 */
export const isOpenNow = (r: { isOpen: boolean }) => r.isOpen;
