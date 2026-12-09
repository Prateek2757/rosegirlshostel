/**
 * Rose Girls Hostel, Devkota Sadak, Kathmandu.
 * Coordinates are calculated from the user-supplied plus code M8WQ+43F.
 * Confirm that the pin is at the actual hostel entrance before publishing.
 */
export const HOSTEL = {
    name: "Rose Girls Hostel",
    address: "M8WQ+43F, Devkota Sadak, Kathmandu, Nepal",
    position: { lat: 27.69505, lng: 85.338965 },
  } as const;
  
  export const CATEGORY_IDS = [
    "marts",
    "schools",
    "colleges",
    "bus",
    "health",
    "banks",
    "cafes",
  ] as const;
  
  export type PlaceCategory = (typeof CATEGORY_IDS)[number];
  
  export type NearbyPlace = {
    id: string;
    name: string;
    address: string;
    category: PlaceCategory;
    lat: number;
    lng: number;
    /** Straight-line distance; not walking or driving distance. */
    distanceMeters: number;
  };
  
  export type NearbyResponse = {
    places: NearbyPlace[];
    failedCategories: PlaceCategory[];
    radiusMeters: number;
    resultLimitPerCategory: number;
  };
  
  export function straightLineMeters(
    from: { lat: number; lng: number },
    to: { lat: number; lng: number },
  ): number {
    const toRad = (degrees: number) => (degrees * Math.PI) / 180;
    const dLat = toRad(to.lat - from.lat);
    const dLng = toRad(to.lng - from.lng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(from.lat)) *
        Math.cos(toRad(to.lat)) *
        Math.sin(dLng / 2) ** 2;
    return Math.round(2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a))));
  }
  
  export function directionsUrl(place: NearbyPlace): string {
    const query = new URLSearchParams({
      api: "1",
      origin: `${HOSTEL.position.lat},${HOSTEL.position.lng}`,
      destination: `${place.lat},${place.lng}`,
      destination_place_id: place.id,
      travelmode: "walking",
    });
    return `https://www.google.com/maps/dir/?${query.toString()}`;
  }
  
  export function placeUrl(place: NearbyPlace): string {
    const query = new URLSearchParams({
      api: "1",
      query: `${place.name}, Kathmandu, Nepal`,
      query_place_id: place.id,
    });
    return `https://www.google.com/maps/search/?${query.toString()}`;
  }
  
  export const hostelDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${HOSTEL.position.lat},${HOSTEL.position.lng}`)}`;
  