import { NextRequest, NextResponse } from "next/server";
import {
  CATEGORY_IDS,
  HOSTEL,
  straightLineMeters,
  type NearbyPlace,
  type NearbyResponse,
  type PlaceCategory,
} from "@/lib/nearby-places";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
].join(",");

type GooglePlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
};

type GoogleResult = { places?: GooglePlace[] };

type SearchConfig =
  | { kind: "nearby"; types: string[] }
  | { kind: "text"; query: string };

// All nearby types are supported by Places API (New).
// Google does not have a 'college' Nearby Search type: use Text Search for that.
const SEARCHES: Record<PlaceCategory, SearchConfig> = {
  marts: {
    kind: "nearby",
    types: ["supermarket", "grocery_store", "convenience_store", "department_store", "general_store"],
  },
  schools: {
    kind: "nearby",
    types: ["school", "primary_school", "secondary_school"],
  },
  colleges: { kind: "text", query: "colleges in Mid Baneshwor Kathmandu Nepal" },
  bus: {
    kind: "nearby",
    types: ["bus_stop", "bus_station", "transit_station", "transit_stop"],
  },
  health: {
    kind: "nearby",
    types: ["hospital", "medical_clinic", "medical_center", "pharmacy"],
  },
  banks: { kind: "nearby", types: ["bank", "atm"] },
  cafes: { kind: "nearby", types: ["cafe", "bakery", "restaurant"] },
};

async function searchCategory(
  category: PlaceCategory,
  radiusMeters: number,
  apiKey: string,
): Promise<NearbyPlace[]> {
  const search = SEARCHES[category];
  const circle = {
    center: {
      latitude: HOSTEL.position.lat,
      longitude: HOSTEL.position.lng,
    },
    radius: radiusMeters,
  };

  const isNearby = search.kind === "nearby";
  const url = isNearby
    ? "https://places.googleapis.com/v1/places:searchNearby"
    : "https://places.googleapis.com/v1/places:searchText";

  const body = isNearby
    ? {
        includedTypes: search.types,
        maxResultCount: 20,
        rankPreference: "DISTANCE",
        languageCode: "en",
        locationRestriction: { circle },
      }
    : {
        textQuery: search.query,
        pageSize: 20,
        rankPreference: "DISTANCE",
        languageCode: "en",
        locationBias: { circle },
      };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": FIELD_MASK,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    // Do not send the API key or raw Google error payload to the browser.
    console.error(`Google Places request for ${category} failed: HTTP ${response.status}`);
    throw new Error(`Places lookup failed for ${category}`);
  }

  const data = (await response.json()) as GoogleResult;
  const items: NearbyPlace[] = [];

  for (const place of data.places ?? []) {
    const name = place.displayName?.text;
    const lat = place.location?.latitude;
    const lng = place.location?.longitude;
    if (!place.id || !name || typeof lat !== "number" || typeof lng !== "number") continue;

    const distanceMeters = straightLineMeters(HOSTEL.position, { lat, lng });
    // Text Search uses location BIAS, not a hard radius restriction.
    if (distanceMeters > radiusMeters) continue;

    items.push({
      id: place.id,
      name,
      address: place.formattedAddress ?? "Kathmandu, Nepal",
      category,
      lat,
      lng,
      distanceMeters,
    });
  }

  return items.sort((a, b) => a.distanceMeters - b.distanceMeters);
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Live nearby places are not configured. Set GOOGLE_PLACES_API_KEY on the server." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const params = request.nextUrl.searchParams;
  const requestedRadius = Number(params.get("radius") ?? "1500");
  const radiusMeters = [500, 1000, 1500, 2000, 3000].includes(requestedRadius)
    ? requestedRadius
    : 1500;

  const rawCategory = params.get("category") ?? "all";
  if (rawCategory !== "all" && !CATEGORY_IDS.includes(rawCategory as PlaceCategory)) {
    return NextResponse.json({ error: "Invalid category." }, { status: 400 });
  }

  const categories: PlaceCategory[] = rawCategory === "all"
    ? [...CATEGORY_IDS]
    : [rawCategory as PlaceCategory];

  // One Google search per category (7 for 'all'). The result cap is 20/category,
  // not an exhaustive record of every place shown on Google Maps.
  const results = await Promise.allSettled(
    categories.map((category) => searchCategory(category, radiusMeters, apiKey)),
  );

  const failedCategories: PlaceCategory[] = [];
  const byPlaceId = new Map<string, NearbyPlace>();
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      failedCategories.push(categories[index]);
      return;
    }
    for (const place of result.value) {
      if (!byPlaceId.has(place.id)) byPlaceId.set(place.id, place);
    }
  });

  if (failedCategories.length === categories.length) {
    return NextResponse.json(
      { error: "Google Places could not load. Verify API permissions, billing, and your server API key." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  const payload: NearbyResponse = {
    places: [...byPlaceId.values()].sort((a, b) => a.distanceMeters - b.distanceMeters),
    failedCategories,
    radiusMeters,
    resultLimitPerCategory: 20,
  };

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
