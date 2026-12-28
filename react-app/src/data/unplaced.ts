/**
 * An account the rebuild could not put on the map at all: nothing in the
 * county's data matched its address and it never had a pin. Written by
 * scripts/build-locations.mjs to public/data/unplaced.json. No names.
 */
export interface UnplacedAccount {
  acct: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  reason: string;
}

/** Loads the unplaced accounts. A missing file is not an error: there are simply none to list. */
export async function loadUnplaced(): Promise<UnplacedAccount[]> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/unplaced.json`);
    if (!res.ok) return [];
    const raw = (await res.json()) as UnplacedAccount[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}
