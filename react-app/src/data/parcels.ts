import { WATER } from "../config/water";
import { legislatorsLink, parcelsAppLink } from "../vendor/address-lookup/addressLookup.js";

/**
 * What the app knows about a county parcel a water account sits on. Written by
 * scripts/build-locations.mjs to public/data/parcels.json, keyed by parcel
 * number, from TrumbullCountyParcels. It carries no owner name on purpose.
 */
export interface ParcelFacts {
  /** Ohio land-use code, e.g. "510" (single-family dwelling). */
  u: string;
  /** Acres. */
  a: number | null;
  /** Land, building and total market value, in dollars. */
  lm: number | null;
  bm: number | null;
  tm: number | null;
  /** Taxable (assessed) value, in dollars. */
  ta: number | null;
  /** Last sale date, YYYY-MM-DD, or "". */
  s: string;
  /** The parcel's own jurisdiction, from the county. */
  j: string;
  /** The parcel's address as the county writes it, e.g. "543 KLINE". */
  f: string;
}

export type ParcelIndex = Record<string, ParcelFacts>;

/** Loads the parcel facts. A missing file is not an error: the app just shows no parcel section. */
export async function loadParcels(): Promise<ParcelIndex> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/parcels.json`);
    if (!res.ok) return {};
    return (await res.json()) as ParcelIndex;
  } catch {
    return {};
  }
}

// The fleet's parcel classes: the first digit of the Ohio land-use code. Names
// match TrumbullCountyParcels (parcels-core/data/structTypes.ts).
const MAJOR_CLASS: Record<string, string> = {
  "1": "Agricultural",
  "2": "Mineral",
  "3": "Industrial",
  "4": "Commercial",
  "5": "Residential",
  "6": "Exempt (public / charitable)",
  "7": "Exempt / other",
  "8": "Public utility",
  "9": "Other",
};

/** "510" -> "Residential (510)". */
export function landUseLabel(code: string | null | undefined): string {
  const c = String(code ?? "").trim();
  if (!c) return "Not recorded";
  return `${MAJOR_CLASS[c[0]] ?? "Unclassified"} (${c})`;
}

export const dollars = (n: number | null | undefined): string =>
  n == null ? "\u2014" : `$${Math.round(n).toLocaleString()}`;

/**
 * Link that opens this parcel in the county parcels app, built by the
 * fleet's shared address-lookup library so every app links the same way.
 */
export function openParcelUrl(parcelId: string, lat: number, lon: number): string | null {
  return parcelsAppLink(WATER.county, { parcelId, lat, lon });
}

/**
 * Link to the state representative and state senator for a service address, and
 * the bills they sponsored, in the fleet's Ohio Legislation app. Built by the
 * shared address-lookup library. The link carries the pin and the street address
 * only: no account number and no customer name.
 */
export function legislatorsUrl(lat: number, lon: number, address: string): string | null {
  return legislatorsLink(lat, lon, address);
}
