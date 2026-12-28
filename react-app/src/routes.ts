// URL routes (fleet standard): every tab and report is reachable by URL.
//   #/view/map   #/view/list   #/view/summary   #/view/reports
//   #/report/review   #/report/approximate   #/report/unplaced
//   A report's sort follows as a query: #/report/review?sortedby=address&dir=up
// Ported from OhioLearningInstitutions/src/routes.ts. Copy link hands out the
// same address with no "#" in it (src/lib/reportLinks.ts).

export type AppView = "map" | "list" | "summary" | "reports";
export type ReportId = "review" | "approximate" | "unplaced";

export interface Route {
  view: AppView;
  report: ReportId;
  /** Everything after "?" in the "#" address (the report's sort). */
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
      "Accounts the rebuild could not place with confidence. Each keeps its earlier pin until someone settles it. The Issue column says why; the next column says what the county's data shows. Click a row to see it on the map. The filters above do not narrow this list.",
  },
  {
    id: "approximate",
    label: "Approximate pins",
    blurb:
      "Accounts whose address is not in the county's address data. Each is pinned on the nearest known house number on its own street, or on the site it belongs to, so the pin is close but not exact. Click a row to see it on the map. The filters above do not narrow this list.",
  },
  {
    id: "unplaced",
    label: "Not on the map",
    blurb:
      "Accounts in the supplier's list that could not be put on the map at all: nothing in the county's address data matches the address as written. They are not counted in the totals above. The filters above do not narrow this list.",
  },
];

export const DEFAULT_ROUTE: Route = { view: "map", report: "review", query: "" };

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, "");
  const cut = raw.indexOf("?");
  const parts = (cut < 0 ? raw : raw.slice(0, cut)).split("/").filter(Boolean);
  const query = cut < 0 ? "" : raw.slice(cut + 1);
  if (parts[0] === "view") {
    const found = TABS.find((t) => t.id === parts[1]);
    if (found) return { ...DEFAULT_ROUTE, view: found.id };
  }
  if (parts[0] === "report") {
    const found = REPORTS.find((r) => r.id === parts[1]);
    // A report the app does not have opens the first one, without the stray sort.
    return found ? { view: "reports", report: found.id, query } : { ...DEFAULT_ROUTE, view: "reports" };
  }
  return DEFAULT_ROUTE;
}

export function routeHash(route: Pick<Route, "view" | "report"> & { query?: string }): string {
  if (route.view === "reports") return `#/report/${route.report}${route.query ? `?${route.query}` : ""}`;
  return `#/view/${route.view}`;
}
