/**
 * Everything that makes this water app McDonald's and not another town's.
 * The four water apps (Girard, Hubbard, McDonald, Niles) share the rest of
 * src/ unchanged; to bring a fix across, copy src/ and keep this file.
 */
export const WATER = {
  /** GitHub repository and Pages path. */
  repo: "McDonaldOhioWater",
  /** Title in the header, the help pane and the browser tab. */
  title: "McDonald Ohio Water Accounts Map",
  /** The home jurisdiction, exactly as the boundary data names it. */
  place: "McDonald",
  /** "city" or "village": the app says "outside McDonald village limits". */
  placeKind: "village",
  /** Who runs the water system, as written in sentences. */
  supplier: "Village of McDonald",
  /** Where most of the accounts outside the limits are, as written in sentences. */
  beyond: "Weathersfield Township",
  /** County whose parcels app the Open parcel button opens. */
  county: "Trumbull",
  /**
   * How the pins were first placed, for the help text shown until
   * scripts/build-locations.mjs has rebuilt them: "geocoder" (an outside
   * geocoding service) or "parcels" (matched to county parcels).
   */
  firstBuild: "geocoder" as "geocoder" | "parcels",
  /** Where the map opens. */
  mapCenter: [41.15972472901409, -80.72895425690142] as [number, number],
  mapZoom: 14,
} as const;

/** "city limits" or "village limits". */
export const LIMITS = `${WATER.placeKind} limits`;
