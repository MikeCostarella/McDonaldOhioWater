// URL routes (fleet standard): every tab, report, filter and account is reachable by URL.
//   #/view/map   #/view/list   #/view/summary   #/view/reports
//   #/report/review   #/report/approximate   #/report/unplaced
//   #/view/map/account/07023-001         one account: the map opens on its pin with its details
// What narrows the lists follows as a query, written only when it is on:
//   ?q=park ave                          the search
//   ?jur=Girard~Liberty Township         the jurisdictions ticked (or ?nojur= the ones unticked,
//   ?streets=PARK AVE~STATE ST            whichever list is shorter); the same for streets
//   ?sortedby=address&dir=up             a report's sort
// A link stores the question, not the answer: it opens on whatever data the app holds that day.
// Ported from OhioSchoolDistricts/src/lib/route.ts. Copy link hands out the same
// address with no "#" in it (src/lib/reportLinks.ts).

export type AppView = "map" | "list" | "summary" | "reports";
export type ReportId = "review" | "approximate" | "unplaced";

export interface Route {
  view: AppView;
  report: ReportId;
  /** The account whose details are open, by account number; null for none. */
  account: string | null;
  /** Everything after "?" in the "#" address: the search, the filters and a report's sort. */
  query: string;
}

export const TABS: { id: AppView; label: string; hint: string }[] = [
  { id: "map", label: "Map", hint: "Show the water service locations on a map" },
  { id: "list", label: "Accounts List", hint: "Show the water accounts as a searchable, sortable list" },
  { id: "summary", label: "Jurisdiction Summary", hint: "Show locations and accounts counted by the city or township they sit in" },
  { id: "reports", label: "Reports", hint: "Show the reports: accounts to review and approximate pins" },
];

export const REPORTS: { id: ReportId; label: string; blurb: string }[] = [
  {
    id: "review",
    label: "Accounts to review",
    blurb:
      "Accounts the rebuild could not place with confidence. Each keeps its earlier pin until someone settles it. The Issue column says why; the next column says what the county's data shows. Click a row to see it on the map. The search and the Jurisdiction and Street filters above narrow this list.",
  },
  {
    id: "approximate",
    label: "Approximate pins",
    blurb:
      "Accounts whose address is not in the county's address data. Each is pinned on the nearest known house number on its own street, or on the site it belongs to, so the pin is close but not exact. Click a row to see it on the map. The search and the Jurisdiction and Street filters above narrow this list.",
  },
  {
    id: "unplaced",
    label: "Not on the map",
    blurb:
      "Accounts in the supplier's list that could not be put on the map at all: nothing in the county's address data matches the address as written. They are not counted in the totals above. The search narrows this list; they have no pin, so the Jurisdiction and Street filters do not.",
  },
];

export const DEFAULT_ROUTE: Route = { view: "map", report: "review", account: null, query: "" };

/** The names the app reads after "?". The two sort names belong to the Reports tab alone. */
export const SORT_NAMES = ["sortedby", "dir"] as const;
/** Lists in a link ("Girard~Liberty Township") are joined with this; no street or place name has one. */
export const LIST_JOIN = "~";

/**
 * A ticked-boxes filter as it goes in a link: nothing when every box is ticked, otherwise the
 * ticked names under `on` or the unticked ones under `off`, whichever is the shorter list.
 */
export function writeTicks(q: URLSearchParams, on: string, off: string, ticked: Set<string>, all: string[]): void {
  if (ticked.size >= all.length) return;
  const yes = all.filter((n) => ticked.has(n));
  const no = all.filter((n) => !ticked.has(n));
  if (yes.length <= no.length) q.set(on, yes.join(LIST_JOIN));
  else q.set(off, no.join(LIST_JOIN));
}

/** The reverse: which boxes a link ticks. A name the data no longer has is ignored. */
export function readTicks(q: URLSearchParams, on: string, off: string, all: string[]): Set<string> {
  const list = (v: string | null) => new Set((v ?? "").split(LIST_JOIN).filter(Boolean));
  if (q.has(on)) { const yes = list(q.get(on)); return new Set(all.filter((n) => yes.has(n))); }
  if (q.has(off)) { const no = list(q.get(off)); return new Set(all.filter((n) => !no.has(n))); }
  return new Set(all);
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, "");
  const cut = raw.indexOf("?");
  const parts = (cut < 0 ? raw : raw.slice(0, cut)).split("/").filter(Boolean);
  const r: Route = { ...DEFAULT_ROUTE, query: cut < 0 ? "" : raw.slice(cut + 1) };
  for (let i = 0; i < parts.length - 1; i += 2) {
    let value = parts[i + 1];
    try {
      value = decodeURIComponent(value);
    } catch {
      /* a stray % in a pasted link: use it as it came */
    }
    if (parts[i] === "view") {
      const found = TABS.find((t) => t.id === value);
      if (found) r.view = found.id;
    } else if (parts[i] === "report") {
      // A report the app does not have opens the first one.
      r.view = "reports";
      r.report = REPORTS.find((x) => x.id === value)?.id ?? DEFAULT_ROUTE.report;
    } else if (parts[i] === "account") {
      r.account = value;
    }
  }
  return r;
}

export function routeHash(route: Pick<Route, "view" | "report"> & { account?: string | null; query?: string }): string {
  const base = route.view === "reports" ? `#/report/${route.report}` : `#/view/${route.view}`;
  const account = route.account ? `/account/${encodeURIComponent(route.account)}` : "";
  return `${base}${account}${route.query ? `?${route.query}` : ""}`;
}

/** A query with its sort taken out: what carries over when the tab or the report changes. */
export function withoutSort(query: string): string {
  const q = new URLSearchParams(query);
  for (const k of SORT_NAMES) q.delete(k);
  return q.toString();
}
