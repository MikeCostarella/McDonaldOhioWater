// Copied from FleetStandards/templates/report-links.ts on 28 Dec 2026; only PATH_KEYS and
// FILTER_KEYS are set for this app. Fix the template first, then copy again.
//
// Fleet template: report links (standard `report-links`, STANDARDS.md).
//
// A report link stores the QUESTION, not the answer: which report, which
// filters, which column it is sorted by and in which direction. Whoever opens
// the link gets that question answered from whatever data the app holds that
// day. Nothing in a link is a number from the report.
//
// This file is the part every app can share. It turns the fleet's "#" address
//
//     #/county/trumbull/report/revenue?q=canf&sortedby=state&dir=down
//
// into a query link with no "#" in it, and back:
//
//     ?county=trumbull&report=revenue&q=canf&sortedby=state&dir=down
//
// The app keeps working in the "#" form (it reads location.hash as before).
// Copy link hands out the query form, because some places a link is pasted
// (posts, messages, mail programs, link shorteners) cut it off at the "#".
//
// To use it:
//   1. Copy this file to src/lib/reportLinks.ts. Set PATH_KEYS to the segment
//      names this app's "#" address uses and FILTER_KEYS to every name it reads
//      after "?". A name left out of either list is dropped from copied links.
//   2. src/main.tsx: call adoptQueryLink(FILTER_KEYS) before ReactDOM.createRoot(...).
//   3. Every "Copy link" button copies queryLink(), not location.href.
//   4. The Reports tab takes its sort from the address (readSort) and writes
//      it back on a heading click (writeSort); it does not hold it in useState.
//   5. A new report drops the sort; an unknown sortedby is ignored.
//
// Reference app: OhioSchoolDistricts (src/lib/route.ts, components/ReportsView.tsx),
// where these live inside the app's own typed Route. Built Dec 10 2026.
// First app to use this file as it stands: OhioSchools (src/lib/reportLinks.ts).

/** The "/name/value" segments this app's "#" address uses, in the order it writes them. EDIT PER APP. */
export const PATH_KEYS: readonly string[] = ["view", "report", "account"];

/** Every name this app reads after "?" in its "#" address, plus the report sort. EDIT PER APP. */
export const FILTER_KEYS: readonly string[] = ["q", "jur", "nojur", "streets", "nostreets", "sortedby", "dir"];

/** "down" = highest first / Z to A. "up" = lowest first / A to Z. */
export type SortDir = "up" | "down";

/** "#/county/trumbull/report/revenue?q=canf" -> "?county=trumbull&report=revenue&q=canf"; "" for a bare address. */
export function hashToQuery(hash: string, pathKeys: readonly string[] = PATH_KEYS): string {
  const raw = hash.replace(/^#\/?/, "");
  const cut = raw.indexOf("?");
  const parts = (cut < 0 ? raw : raw.slice(0, cut)).split("/").filter(Boolean);
  const out = new URLSearchParams();
  for (let i = 0; i < parts.length - 1; i += 2) {
    if (!pathKeys.includes(parts[i])) continue;
    let v = parts[i + 1];
    try {
      v = decodeURIComponent(v);
    } catch {
      /* a stray % in a pasted link: use it as it came */
    }
    out.set(parts[i], v);
  }
  // A path name wins over a filter of the same name, so a link cannot say two things.
  new URLSearchParams(cut < 0 ? "" : raw.slice(cut + 1)).forEach((v, k) => {
    if (!out.has(k)) out.set(k, v);
  });
  const qs = out.toString().replace(/%2C/g, ",").replace(/\+/g, "%20");
  return qs ? `?${qs}` : "";
}

/**
 * "?county=trumbull&report=revenue&q=canf" -> "#/county/trumbull/report/revenue?q=canf".
 * `filterKeys` are the names the app reads after "?" in its "#" address. null when the address
 * carries none of the app's names (a tracker's ?utm_source= alone is not a link into the app).
 */
export function queryToHash(search: string, filterKeys: readonly string[], pathKeys: readonly string[] = PATH_KEYS): string | null {
  const p = new URLSearchParams(search);
  const path = pathKeys.filter((k) => p.get(k)).map((k) => `${k}/${encodeURIComponent(p.get(k) as string).replace(/%2C/g, ",")}`);
  const rest = new URLSearchParams();
  for (const k of filterKeys) if (p.has(k)) rest.set(k, p.get(k) as string);
  const qs = rest.toString().replace(/%2C/g, ",").replace(/\+/g, "%20");
  if (!path.length && !qs) return null;
  return `#/${path.join("/")}${qs ? `?${qs}` : ""}`;
}

/** The page now showing, as a link with no "#" to pass on. Every Copy link button copies this. */
export function queryLink(pathKeys: readonly string[] = PATH_KEYS): string {
  return `${location.origin}${location.pathname}${hashToQuery(location.hash, pathKeys)}`;
}

/**
 * Opened from a query link: move it into the "#" form before anything reads the address.
 * Call once in main.tsx, before the app renders. A link that has both keeps its "#" part.
 * Query names that are not the app's (a tracker's) are left where they are.
 */
export function adoptQueryLink(filterKeys: readonly string[], pathKeys: readonly string[] = PATH_KEYS): void {
  try {
    if (location.hash.length > 1) return;
    const hash = queryToHash(location.search, filterKeys, pathKeys);
    if (!hash) return;
    const keep = new URLSearchParams(location.search);
    for (const k of [...pathKeys, ...filterKeys]) keep.delete(k);
    const left = keep.toString();
    history.replaceState(null, "", `${location.pathname}${left ? `?${left}` : ""}${hash}`);
  } catch {
    /* an address the browser will not rewrite: the app opens on its front page */
  }
}

/** Every app's filter names include these two. */
export const SORT_KEYS = ["sortedby", "dir"] as const;

/**
 * The sort a link asks for. `sortedby` is a column's link name: short, lower case, letters and
 * digits ("state", "value", "district"). The report decides which names it has; one it does not
 * have means "the report's own order". With no `dir`, a number column sorts down and a text
 * column up, and the report applies that default.
 */
export function readSort(query: URLSearchParams): { by: string; dir: SortDir | null } | null {
  const by = (query.get("sortedby") ?? "").toLowerCase();
  if (!/^[a-z0-9]{1,20}$/.test(by)) return null;
  const dir = (query.get("dir") ?? "").toLowerCase();
  return { by, dir: dir === "up" || dir === "down" ? dir : null };
}

/** Write (or, with null, remove) the sort in a query. Always write `dir`, so the link says it outright. */
export function writeSort(query: URLSearchParams, sort: { by: string; dir: SortDir } | null): void {
  query.delete("sortedby");
  query.delete("dir");
  if (sort) {
    query.set("sortedby", sort.by);
    query.set("dir", sort.dir);
  }
}
