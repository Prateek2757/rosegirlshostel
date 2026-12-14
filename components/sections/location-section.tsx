"use client";

import { useEffect, useMemo, useState } from "react";
import { site } from "@/lib/data/site";
import {
  AdvancedMarker,
  APIProvider,
  CollisionBehavior,
  Map,
  useMap,
} from "@vis.gl/react-google-maps";
import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  BusFront,
  CheckCircle2,
  Coffee,
  Cross,
  GraduationCap,
  Loader2,
  MapPin,
  MapPinned,
  Navigation2,
  School,
  Search,
  ShoppingBasket,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  CATEGORY_IDS,
  HOSTEL,
  directionsUrl,
  hostelDirectionsUrl,
  placeUrl,
  straightLineMeters,
  type NearbyPlace,
  type NearbyResponse,
  type PlaceCategory,
} from "@/lib/nearby-places";

type ActiveCategory = "all" | PlaceCategory;

const CATEGORY_DETAILS: Record<
  PlaceCategory,
  { label: string; icon: LucideIcon; marker: string }
> = {
  marts: { label: "Marts & groceries", icon: ShoppingBasket, marker: "#d15b8c" },
  schools: { label: "Schools", icon: School, marker: "#7c78c6" },
  colleges: { label: "Colleges", icon: GraduationCap, marker: "#a45bca" },
  bus: { label: "Bus stops", icon: BusFront, marker: "#3e9b9b" },
  health: { label: "Hospitals & pharmacies", icon: Cross, marker: "#da7056" },
  banks: { label: "Banks & ATMs", icon: Banknote, marker: "#be9b41" },
  cafes: { label: "Cafés & restaurants", icon: Coffee, marker: "#9c8065" },
};

const DISTANCES = [
  { value: 500, label: "500 m" },
  { value: 1000, label: "1 km" },
  { value: 1500, label: "1.5 km" },
  { value: 2000, label: "2 km" },
  { value: 3000, label: "3 km" },
];

function formatDistance(meters: number) {
  return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`;
}

/**
 * The list can contain every result, but the map deliberately renders no more
 * than six small markers to avoid the overlap in the original screenshot.
 * We feature transport, colleges, a grocery and a cafe first.
 */
const MAP_PIN_LIMIT = 10;
const MAP_SPACING_METERS = 110;
const FEATURED_ORDER: PlaceCategory[] = [
  "colleges", "bus", "colleges", "bus", "marts", "cafes",
];
const PREVIEW_COUNTS: Record<PlaceCategory, number> = {
  colleges: 3, bus: 3, marts: 2, cafes: 2, schools: 1, health: 1, banks: 1,
};

function chooseMapPins(
  filtered: NearbyPlace[],
  category: ActiveCategory,
  search: string,
  selected: NearbyPlace | null,
): NearbyPlace[] {
  const capacity = MAP_PIN_LIMIT - (selected ? 1 : 0);
  const chosen: NearbyPlace[] = [];
  const activeOrHome = [HOSTEL.position, ...(selected ? [selected] : [])];

  // Never show overlapping pins: a selected list item gets priority.
  const addIfSpaced = (place: NearbyPlace) => {
    if (place.id === selected?.id || chosen.some((p) => p.id === place.id)) return false;
    const points = [...activeOrHome, ...chosen];
    if (points.some((p) => straightLineMeters(p, place) < MAP_SPACING_METERS)) return false;
    chosen.push(place);
    return true;
  };

  if (category === "all" && !search.trim()) {
    for (const key of FEATURED_ORDER) {
      const candidates = filtered
        .filter((p) => p.category === key)
        .sort((a, b) => a.distanceMeters - b.distanceMeters);
      for (const place of candidates) if (addIfSpaced(place)) break;
      if (chosen.length >= capacity) break;
    }
  }

  if (chosen.length < capacity) {
    for (const place of [...filtered].sort((a, b) => a.distanceMeters - b.distanceMeters)) {
      addIfSpaced(place);
      if (chosen.length >= capacity) break;
    }
  }
  // The selected item always appears, even when all other markers hide.
  return selected ? [...chosen, selected] : chosen;
}

function getPreviewPlaces(filtered: NearbyPlace[], category: ActiveCategory) {
  if (category !== "all") return filtered.slice(0, 12);
  const preview: NearbyPlace[] = [];
  for (const key of CATEGORY_IDS) {
    preview.push(
      ...filtered
        .filter((place) => place.category === key)
        .sort((a, b) => a.distanceMeters - b.distanceMeters)
        .slice(0, PREVIEW_COUNTS[key]),
    );
  }
  return preview.sort((a, b) => a.distanceMeters - b.distanceMeters);
}

/** Keep the initial map centered on the hostel, not the entire search radius. */
function MapCamera({ selected }: { selected: NearbyPlace | null }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    if (selected) {
      map.panTo({ lat: selected.lat, lng: selected.lng });
      map.setZoom(16);
    } else {
      map.panTo(HOSTEL.position);
      map.setZoom(15.5);
    }
  }, [map, selected]);
  return null;
}

function LiveMap({
  places,
  selected,
  onSelect,
}: {
  places: NearbyPlace[];
  selected: NearbyPlace | null;
  onSelect: (place: NearbyPlace) => void;
}) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    return (
      <div className="relative size-full">
        <iframe
          src={site.mapEmbedFallback}
          title="Map of Rose Girls Hostel, Devkota Sadak, Kathmandu"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="size-full border-0"
          allowFullScreen
        />
        <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-rose-100 bg-white/95 p-4 text-sm text-stone-700 shadow-xl backdrop-blur dark:border-rose-900/40 dark:bg-[#241c29]/95 dark:text-stone-200">
          Configure <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to show interactive place markers.
        </div>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey}>
      <Map
        mapId={process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID"}
        defaultCenter={HOSTEL.position}
        defaultZoom={15}
        gestureHandling="cooperative"
        disableDefaultUI
        zoomControl
        clickableIcons={false}
        className="size-full"
      >
        <MapCamera selected={selected} />
        <AdvancedMarker
          position={HOSTEL.position}
          title="Open Rose Girls Hostel in Google Maps (opens in a new tab)"
          clickable
          onClick={() => window.open(site.mapUrl, "_blank", "noopener,noreferrer")}
          zIndex={200}
          collisionBehavior={CollisionBehavior.REQUIRED_AND_HIDES_OPTIONAL}
        >
          <div className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-full border-2 border-white bg-[#b83770] px-3 py-2 text-[11px] font-semibold text-white shadow-[0_4px_16px_rgba(101,26,60,0.24)] transition-colors hover:bg-[#942557]">
            <MapPin className="size-4" /> Rose
          </div>
        </AdvancedMarker>
        {places.map((place) => {
          const detail = CATEGORY_DETAILS[place.category];
          const Icon = detail.icon;
          const active = selected?.id === place.id;
          return (
            <AdvancedMarker
              key={place.id}
              position={{ lat: place.lat, lng: place.lng }}
              title={place.name}
              onClick={() => onSelect(place)}
              zIndex={active ? 100 : 1}
              collisionBehavior={active ? CollisionBehavior.REQUIRED : CollisionBehavior.OPTIONAL_AND_HIDES_LOWER_PRIORITY}
            >
              <div
                className={`grid place-items-center rounded-full border-2 border-white text-white shadow-md transition-transform hover:scale-110 ${active ? "size-9 ring-[3px] ring-rose-200" : "size-7"}`}
                style={{ backgroundColor: detail.marker }}
              >
                <Icon className={active ? "size-4" : "size-3.5"} strokeWidth={2.1} />
              </div>
            </AdvancedMarker>
          );
        })}
      </Map>
    </APIProvider>
  );
}

export function LocationSection() {
  const [category, setCategory] = useState<ActiveCategory>("all");
  const [radius, setRadius] = useState(1500);
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedCategories, setFailedCategories] = useState<PlaceCategory[]>([]);

  // One server request per radius, not one request each time a filter is clicked.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setSelectedId(null);
    setShowAll(false);

    (async () => {
      try {
        const response = await fetch(`/api/locationSearch?category=all&radius=${radius}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const contentType = response.headers.get("content-type") ?? "";
        if (!contentType.includes("application/json")) {
          throw new Error(`Nearby API returned HTTP ${response.status}. Check app/api/nearby/route.ts.`);
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load nearby places.");
        if (controller.signal.aborted) return;
        const result = data as NearbyResponse;
        setPlaces(result.places);
        setFailedCategories(result.failedCategories);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Could not load nearby places.");
        setPlaces([]);
        setFailedCategories([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [radius]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return places.filter((place) => {
      if (category !== "all" && place.category !== category) return false;
      if (!query) return true;
      return `${place.name} ${place.address}`.toLocaleLowerCase().includes(query);
    });
  }, [category, places, search]);

  const selected = useMemo(
    () => filtered.find((place) => place.id === selectedId) ?? null,
    [filtered, selectedId],
  );

  // A short, useful list by default; searching reveals every matching result.
  const listPlaces = useMemo(
    () => showAll || search.trim() ? filtered : getPreviewPlaces(filtered, category),
    [filtered, category, search, showAll],
  );
  const mapPlaces = useMemo(
    () => chooseMapPins(filtered, category, search, selected),
    [filtered, category, search, selected],
  );

  const totals = useMemo(() => {
    const counts = Object.fromEntries(CATEGORY_IDS.map((key) => [key, 0])) as Record<PlaceCategory, number>;
    for (const place of places) counts[place.category]++;
    return counts;
  }, [places]);

  function chooseCategory(next: ActiveCategory) {
    setCategory(next);
    setSelectedId(null);
    setShowAll(false);
  }

  function choosePlace(place: NearbyPlace) {
    setSelectedId(place.id);
  }

  return (
    <section
      id="location"
      aria-labelledby="location-heading"
      className="relative isolate overflow-hidden bg-[#fffafd] py-18 text-[#29202a] dark:bg-[#100e13] dark:text-[#f8f2f6] "
    >
      <div className="pointer-events-none absolute left-[-12rem] top-[-18rem] size-[34rem] rounded-full bg-[#f8ddea]/35 blur-3xl dark:bg-[#9c285c]/10" />
      <div className="pointer-events-none absolute bottom-[-18rem] right-[-12rem] size-[36rem] rounded-full bg-[#f5c9dd]/25 blur-3xl dark:bg-[#a54c8b]/10" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-rose-200/90 bg-rose-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#aa386b] dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-[#f4b2d0]">
            <MapPin className="size-3.5" /> Right where life happens
          </span>
          <h2 id="location-heading" className="heading-section mt-5">
            Everything you need, <span className="text-[#be487d] dark:text-[#ef9abc]">close to home.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-stone-600 dark:text-[#b9aeba] sm:text-base">
            Explore schools, colleges, local marts, public transport, healthcare and everyday favourites around Rose Girls Hostel on Devkota Sadak.
          </p>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-100 bg-white/90 px-5 py-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#fae1ed] text-[#b63770] dark:bg-[#53263d] dark:text-[#f5accd]">
              <MapPinned className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">Rose Girls Hostel</p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{HOSTEL.address}</p>
            </div>
          </div>
          <a
            href={hostelDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#b63770] px-5 text-xs font-semibold text-white transition hover:bg-[#982658] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b63770]"
          >
            <Navigation2 className="size-4" /> Get directions <ArrowUpRight className="size-3.5" />
          </a>
        </div>

        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
          {/* Filters and live results */}
          <div className="overflow-hidden rounded-[28px] border border-[#f1dfe8] bg-white shadow-[0_18px_55px_rgba(116,54,80,0.08)] dark:border-white/10 dark:bg-[#1b1720] dark:shadow-none">
            <div className="border-b border-[#f4e6ec] p-5 dark:border-white/10 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Explore the neighbourhood</p>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    {loading ? "Finding places nearby…" : `${filtered.length} results · up to ${MAP_PIN_LIMIT} map pins`}
                  </p>
                </div>
                <label className="flex items-center gap-2 rounded-xl border border-[#eed9e3] bg-[#fff9fc] px-3 py-2 text-xs font-medium dark:border-white/10 dark:bg-white/[0.04]">
                  <SlidersHorizontal className="size-3.5 text-[#b63770]" />
                  <span className="sr-only">Search radius</span>
                  <select
                    aria-label="Search radius"
                    value={radius}
                    onChange={(event) => setRadius(Number(event.target.value))}
                    className="cursor-pointer bg-transparent outline-none dark:text-stone-100"
                  >
                    {DISTANCES.map((distance) => (
                      <option key={distance.value} value={distance.value} className="text-stone-900">{distance.label} radius</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="relative mt-4">
                <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  placeholder="Search nearby places…"
                  aria-label="Search nearby places"
                  value={search}
                  onChange={(event) => { setSearch(event.target.value); setSelectedId(null); }}
                  className="h-11 w-full rounded-xl border border-[#eedfe8] bg-[#fffbfd] pl-10 pr-10 text-sm outline-none transition placeholder:text-stone-400 focus:border-[#bd628a] focus:ring-2 focus:ring-[#bd628a]/15 dark:border-white/10 dark:bg-white/[0.04] dark:placeholder:text-stone-500"
                />
                {search && (
                  <button type="button" onClick={() => { setSearch(""); setSelectedId(null); }} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#a53168]">
                    <X className="size-4" />
                  </button>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2" aria-label="Filter place types">
                <button
                  type="button"
                  onClick={() => chooseCategory("all")}
                  aria-pressed={category === "all"}
                  className={`rounded-full px-3 py-2 text-xs font-semibold transition ${category === "all" ? "bg-[#b63770] text-white" : "border border-[#f0dfeb] text-stone-600 hover:border-[#cf97b0] dark:border-white/10 dark:text-stone-300"}`}
                >
                  All <span className="ml-1 opacity-75">{places.length}</span>
                </button>
                {CATEGORY_IDS.map((key) => {
                  const item = CATEGORY_DETAILS[key];
                  const Icon = item.icon;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => chooseCategory(key)}
                      aria-pressed={category === key}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition ${category === key ? "bg-[#b63770] text-white" : "border border-[#f0dfeb] text-stone-600 hover:border-[#cf97b0] dark:border-white/10 dark:text-stone-300"}`}
                    >
                      <Icon className="size-3.5" /> {item.label} <span className="opacity-70">{totals[key]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-h-[610px] space-y-2 overflow-y-auto p-3 sm:p-4" aria-live="polite">
              {loading ? (
                <div className="flex min-h-[230px] flex-col items-center justify-center gap-3 text-stone-500 dark:text-stone-400">
                  <Loader2 className="size-6 animate-spin text-[#b63770]" />
                  <p className="text-sm">Searching live Google Maps places…</p>
                </div>
              ) : error ? (
                <div role="alert" className="rounded-2xl bg-rose-50 p-5 text-sm text-[#833e5b] dark:bg-rose-950/30 dark:text-rose-200">
                  <p className="font-semibold">Nearby results are unavailable</p>
                  <p className="mt-2 leading-6">{error}</p>
                  <a
                    className="mt-3 inline-flex items-center gap-1 font-semibold underline"
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`nearby places near ${HOSTEL.position.lat},${HOSTEL.position.lng}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Browse Google Maps instead <ArrowUpRight className="size-3.5" />
                  </a>
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex min-h-[180px] flex-col items-center justify-center px-6 text-center">
                  <MapPin className="size-6 text-[#bf7095]" />
                  <p className="mt-3 text-sm font-semibold">No matching places in this search</p>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">Try another category, clear the search or increase the radius.</p>
                </div>
              ) : (
                listPlaces.map((place) => {
                  const item = CATEGORY_DETAILS[place.category];
                  const Icon = item.icon;
                  const active = selectedId === place.id;
                  return (
                    <article
                      key={place.id}
                      className={`rounded-2xl border p-4 transition ${active ? "border-[#d789aa] bg-[#fff2f8] shadow-sm dark:border-rose-500/50 dark:bg-rose-950/30" : "border-transparent bg-[#fdf9fb] hover:border-[#f3d9e5] dark:bg-white/[0.035] dark:hover:border-white/10"}`}
                    >
                      <button type="button" onClick={() => choosePlace(place)} className="flex w-full items-start gap-3 text-left" aria-label={`Show ${place.name} on map`}>
                        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: item.marker }}>
                          <Icon className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold leading-5">{place.name}</span>
                          <span className="mt-1 block line-clamp-2 text-xs leading-5 text-stone-500 dark:text-stone-400">{place.address}</span>
                          <span className="mt-2 flex items-center gap-1.5 text-xs text-[#b63770] dark:text-[#ef9abc]">
                            <MapPin className="size-3" /> {formatDistance(place.distanceMeters)} straight-line
                          </span>
                        </span>
                        <ArrowRight className={`mt-1 size-4 shrink-0 text-stone-400 transition ${active ? "translate-x-1 text-[#b63770]" : ""}`} />
                      </button>
                      <div className="mt-3 ml-[52px] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold">
                        <a className="inline-flex items-center gap-1 text-[#ae3b71] hover:underline dark:text-[#f1a9cc]" href={directionsUrl(place)} target="_blank" rel="noopener noreferrer">
                          <Navigation2 className="size-3.5" /> Walking route
                        </a>
                        <a className="inline-flex items-center gap-1 text-stone-500 hover:underline dark:text-stone-400" href={placeUrl(place)} target="_blank" rel="noopener noreferrer">
                          Open in Google Maps <ArrowUpRight className="size-3" />
                        </a>
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {!loading && !error && filtered.length > 0 && !search.trim() && (
              <div className="border-t border-[#f4e6ec] px-5 py-3 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAll((current) => !current)}
                  className="w-full rounded-xl bg-[#fff1f7] px-4 py-2.5 text-xs font-semibold text-[#ac3c70] transition hover:bg-[#fce4ee] dark:bg-white/[0.06] dark:text-[#f2a6c7] dark:hover:bg-white/10"
                >
                  {showAll ? "Show the highlights only" : `Show all ${filtered.length} results`}
                </button>
              </div>
            )}

            {failedCategories.length > 0 && !error && (
              <p className="border-t border-rose-100 px-5 py-3 text-xs text-amber-700 dark:border-white/10 dark:text-amber-300" role="status">
                Some categories could not load: {failedCategories.map((key) => CATEGORY_DETAILS[key].label).join(", ")}.
              </p>
            )}
          </div>

          {/* Coordinated, sticky map */}
          <div className="overflow-hidden rounded-[28px] border border-[#f1dfe8] bg-white shadow-[0_18px_55px_rgba(116,54,80,0.08)] dark:border-white/10 dark:bg-[#1b1720] dark:shadow-none lg:sticky lg:top-24">
            <div className="relative h-[390px] sm:h-[480px] lg:h-[575px]">
              <LiveMap places={mapPlaces} selected={selected} onSelect={choosePlace} />
              {!loading && !error && (
                <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-white/70 bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#75465b] shadow-md backdrop-blur dark:border-white/10 dark:bg-[#281f2b]/95 dark:text-[#f3d1df]">
                  <CheckCircle2 className="mr-1 inline size-3.5 text-[#b63770]" /> {mapPlaces.length} highlighted pins <span className="mx-1 text-stone-300">·</span> {filtered.length} results
                </div>
              )}
              {selected && (
                <div className="absolute bottom-5 left-4 right-4 rounded-2xl border border-white/70 bg-white/95 p-4 shadow-xl backdrop-blur dark:border-white/10 dark:bg-[#241b28]/95 sm:left-5 sm:right-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{selected.name}</p>
                      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{formatDistance(selected.distanceMeters)} straight-line away</p>
                    </div>
                    <button type="button" aria-label="Close selected place" onClick={() => setSelectedId(null)} className="rounded-full p-1 text-stone-500 hover:bg-rose-50 dark:hover:bg-white/10">
                      <X className="size-4" />
                    </button>
                  </div>
                  <a href={directionsUrl(selected)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#b63770] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#942557]">
                    See walking directions <ArrowUpRight className="size-3.5" />
                  </a>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[#f2e4eb] bg-white px-5 py-4 text-[11px] leading-5 text-stone-500 dark:border-white/10 dark:bg-[#1b1720] dark:text-stone-400">
              <span>Google Maps data • Distances are straight-line estimates, not walking times.</span>
              <span>Only six map pins at once · search the full list.</span>
            </div>
          </div>
        </div>

        <p className="mx-auto mt-5 max-w-3xl text-center text-xs leading-6 text-stone-500 dark:text-stone-400">
          Search all available nearby results, or tap any place to highlight it on the map. Map pins are intentionally limited so the neighbourhood remains easy to explore. Distances are straight-line estimates; check Google Maps for actual travel times.
        </p>
      </div>
    </section>
  );
}
