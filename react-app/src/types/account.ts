import { WATER } from "../config/water";

// Domain types for the water accounts map (shared by the four water apps).
// Captured verbatim from the prototype's LOCATIONS data shape.

/** A single water-service account at a location. */
export interface WaterAccount {
  /** Account number, e.g. "04313-001". */
  acct: string;
  street: string;
  city: string;
  /** Two-letter state code, e.g. "OH". */
  state: string;
  zip: string;
  lat: number;
  lon: number;
  /**
   * County parcel number this account sits on, or "" when none was linked.
   * Set by scripts/build-locations.mjs; the parcel's facts are in parcels.json.
   */
  parcel: string;
  /**
   * How the parcel was linked: "address" (same house number and street),
   * "number" (same house number on another street: a corner lot) or "nearest"
   * (same street under a different number: apartments, a double). Absent when
   * there is no parcel.
   */
  parcelLink?: "address" | "number" | "nearest";
  /** Account status. Uniformly "Active" in the current dataset. */
  status: string;
  /**
   * Canonical street name (no house number) from the source spreadsheet's
   * StreetName column, assigned at build time by scripts/assign-streets.mjs.
   */
  streetName?: string;
  /**
   * True when this account's pin is not on its own address: either the nearest
   * known house number on its street, or an old pin nobody has confirmed yet.
   * Set by scripts/build-locations.mjs; absent means placed on the address.
   */
  approx?: boolean;
  /**
   * For an approximate pin: what the county's address data lacks and which
   * known address the pin was put on. Written by scripts/build-locations.mjs.
   */
  approxNote?: string;
  /** Why the rebuild sent this account to a person to look at; absent when it did not. */
  review?: string;
  /** What the county data shows about a review account (tools/review-notes.json). */
  reviewNote?: string;
}

/**
 * A map location (a single lat/lon point) holding one or more accounts.
 * Multiple accounts share a point for multi-unit addresses (apartments, etc.).
 */
export interface WaterLocation {
  lat: number;
  lon: number;
  accounts: WaterAccount[];
  /**
   * Jurisdiction the location physically sits in (a city, village or
   * township name), assigned at build time by
   * scripts/assign-jurisdictions.mjs via point-in-polygon. May be undefined
   * if the assignment script hasn't been run.
   */
  jurisdiction?: string;
  /**
   * Primary (most-common) canonical street name at this location, from the
   * source spreadsheet via scripts/assign-streets.mjs.
   */
  streetName?: string;
  /**
   * All distinct street names at this location. Usually one; ~18 corner
   * locations have two. The street filter matches any of these.
   */
  streetNames?: string[];
  /** True when any account here has an approximate pin (see WaterAccount.approx). */
  approx?: boolean;
}

/** The home jurisdiction (src/config/water.ts); accounts outside it are served beyond its limits. */
export const HOME_JURISDICTION: string = WATER.place;
