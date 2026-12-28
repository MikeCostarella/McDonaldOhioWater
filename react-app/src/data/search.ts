import type { WaterLocation } from "../types/account";

/**
 * Find the first location whose any account matches the query by account
 * number or street (case-insensitive substring).
 * Ported from the prototype's doSearch() loop.
 */
export function findLocation(
  locations: WaterLocation[],
  query: string,
): WaterLocation | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  for (const loc of locations) {
    for (const a of loc.accounts) {
      if (
        a.acct.toLowerCase().includes(q) ||
        a.street.toLowerCase().includes(q)
      ) {
        return loc;
      }
    }
  }
  return null;
}

/**
 * All locations with any account matching the query (account number or
 * street). Used to frame every match on the map.
 */
export function findAllLocations(
  locations: WaterLocation[],
  query: string,
): WaterLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  // A whole account number or a whole address is one answer, not every account that
  // contains it ("Hubbard-1" is not also Hubbard-10 through Hubbard-1999).
  const exact = locations.filter((loc) =>
    loc.accounts.some((a) => a.acct.toLowerCase() === q || a.street.toLowerCase() === q),
  );
  if (exact.length) return exact;
  return locations.filter((loc) =>
    loc.accounts.some(
      (a) =>
        a.acct.toLowerCase().includes(q) ||
        a.street.toLowerCase().includes(q),
    ),
  );
}
