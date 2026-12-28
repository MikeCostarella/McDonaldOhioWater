import { WATER } from "./config/water";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import type { WaterLocation } from "./types/account";
import { HOME_JURISDICTION } from "./types/account";
import {
  loadLocations,
  countAccounts,
  countOutsideAccounts,
  jurisdictionCounts,
  streetCounts,
} from "./data/loadLocations";
import { findAllLocations } from "./data/search";
import { loadParcels, type ParcelIndex } from "./data/parcels";
import { loadUnplaced, type UnplacedAccount } from "./data/unplaced";
import { filterLocations } from "./data/filterLocations";
import WaterMap, { MAP_CENTER, MAP_ZOOM } from "./components/WaterMap";
import AccountDialog from "./components/AccountDialog";
import AccountTable from "./components/AccountTable";
import MultiSelectFilter from "./components/MultiSelectFilter";
import MainMenu from "./components/MainMenu";
import JurisdictionSummary from "./components/JurisdictionSummary";
import { useBaseMap } from "./vendor/basemaps/useBaseMap";
import { TABS, parseHash, routeHash, type AppView, type Route } from "./routes";
import ReportsView from "./components/ReportsView";
import Legend from "./components/Legend";
import BuildStamp from "./components/BuildStamp";
import { HelpProvider } from "./vendor/help/HelpContext";
import HelpDrawer from "./vendor/help/HelpDrawer";
import HelpButton from "./vendor/help/HelpButton";
import { buildHelpTopics } from "./help/topics";

/**
 * App shell: header + menu, stats, search and filters, the view tabs
 * (Map / Accounts List / Jurisdiction Summary, each reachable by URL as
 * #/view/<tab>), the detail dialog and the help pane.
 */
export default function App() {
  const [locations, setLocations] = useState<WaterLocation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [parcels, setParcels] = useState<ParcelIndex>({});
  const [unplaced, setUnplaced] = useState<UnplacedAccount[]>([]);
  const [selected, setSelected] = useState<WaterLocation | null>(null);
  const [query, setQuery] = useState("");
  const [noResult, setNoResult] = useState(false);
  const [boundaryVisible, setBoundaryVisible] = useState({
    municipalities: false,
    townships: false,
  });
  const [selectedJur, setSelectedJur] = useState<Set<string> | null>(null);
  const [selectedStreets, setSelectedStreets] = useState<Set<string> | null>(
    null,
  );
  // The tab on screen lives in the address (#/view/<tab>), not only in state,
  // so a link opens on its tab and Back/Forward move between tabs.
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  const view = route.view;
  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const setView = useCallback((next: AppView) => {
    setRoute((r) => {
      const to = { ...r, view: next, query: next === "reports" ? r.query : "" };
      const hash = routeHash(to);
      if (window.location.hash !== hash) window.location.hash = hash;
      return to;
    });
  }, []);
  // From a report row: go to the map, fly to the pin and open its details.
  const showOnMap = useCallback(
    (loc: WaterLocation) => {
      setView("map");
      window.setTimeout(() => {
        mapRef.current?.invalidateSize();
        mapRef.current?.flyTo([loc.lat, loc.lon], 18, { animate: true, duration: 1 });
        window.setTimeout(() => setSelected(loc), 900);
      }, 60);
    },
    [setView],
  );
  const [baseMap, setBaseMap] = useBaseMap();
  // Phones: the Jurisdiction and Street filters fold behind a Filters button
  // (the fleet's folded-filters pattern) so the map keeps most of the screen.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const mapRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    loadLocations()
      .then(setLocations)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    // Parcel facts are an extra: the map works without them.
    loadParcels().then(setParcels);
    loadUnplaced().then(setUnplaced);
  }, []);

  const onMapReady = useCallback((map: LeafletMap) => {
    mapRef.current = map;
  }, []);

  const doSearch = useCallback(() => {
    setNoResult(false);
    const q = query.trim();
    if (!q) return;
    const hits = findAllLocations(locations ?? [], q);
    const map = mapRef.current;

    if (hits.length === 0) {
      setNoResult(true);
      return;
    }

    if (hits.length === 1) {
      // A single hit — zoom to it and open its details.
      const f = hits[0];
      if (map) map.flyTo([f.lat, f.lon], 17, { animate: true, duration: 1 });
      window.setTimeout(() => setSelected(f), 800);
      return;
    }

    // Multiple hits — frame them all rather than jumping to one arbitrary match.
    let minLat = Infinity,
      minLon = Infinity,
      maxLat = -Infinity,
      maxLon = -Infinity;
    for (const p of hits) {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
      if (p.lon < minLon) minLon = p.lon;
      if (p.lon > maxLon) maxLon = p.lon;
    }
    if (map) {
      map.flyToBounds(
        [
          [minLat, minLon],
          [maxLat, maxLon],
        ],
        { padding: [60, 60], maxZoom: 16, animate: true, duration: 1 },
      );
    }
  }, [locations, query]);

  const clearSearch = useCallback(() => {
    setQuery("");
    setNoResult(false);
    mapRef.current?.flyTo(MAP_CENTER, MAP_ZOOM, { animate: true });
  }, []);

  const toggleBoundary = useCallback((id: "municipalities" | "townships") => {
    setBoundaryVisible((v) => ({ ...v, [id]: !v[id] }));
  }, []);

  const locCount = locations?.length ?? 0;
  const acctCount = locations ? countAccounts(locations) : 0;
  const outsideCount = locations
    ? countOutsideAccounts(locations, HOME_JURISDICTION)
    : 0;
  const hasJurisdictions = !!locations?.some((l) => l.jurisdiction);
  const hasStreets = !!locations?.some((l) => l.streetName);

  // Jurisdiction list + counts for the filter dropdown (recomputed only on data change).
  const jurOptions = useMemo(
    () => (locations ? jurisdictionCounts(locations) : []),
    [locations],
  );

  // Street list + counts for the filter dropdown.
  const streetOptions = useMemo(
    () => (locations ? streetCounts(locations) : []),
    [locations],
  );

  // Default to all jurisdictions selected once data has loaded.
  useEffect(() => {
    if (jurOptions.length && selectedJur === null) {
      setSelectedJur(new Set(jurOptions.map((o) => o.name)));
    }
  }, [jurOptions, selectedJur]);

  // Default to all streets selected once data has loaded.
  useEffect(() => {
    if (streetOptions.length && selectedStreets === null) {
      setSelectedStreets(new Set(streetOptions.map((o) => o.name)));
    }
  }, [streetOptions, selectedStreets]);

  // The active filter selections, guarded exactly as they are for the map so
  // the list view shows precisely the same set the markers do.
  const activeJur = hasJurisdictions ? selectedJur ?? undefined : undefined;
  const activeStreets = hasStreets ? selectedStreets ?? undefined : undefined;

  // The filtered locations the list view renders (single source of truth shared
  // with the map via filterLocations).
  const filtered = useMemo(
    () => filterLocations(locations ?? [], activeJur, activeStreets),
    [locations, activeJur, activeStreets],
  );

  // The map lives inside a hidden container while the list is showing. Leaflet
  // measures 0×0 in a display:none parent, so re-measure when we return to it.
  useEffect(() => {
    if (view === "map" && mapRef.current) {
      const id = window.setTimeout(() => mapRef.current?.invalidateSize(), 0);
      return () => window.clearTimeout(id);
    }
  }, [view]);

  // How many of the two filters are narrowing the list (shown on the phone's Filters button).
  const filtersOn =
    (selectedJur && selectedJur.size < jurOptions.length ? 1 : 0) +
    (selectedStreets && selectedStreets.size < streetOptions.length ? 1 : 0);

  // True once the pins have been rebuilt from county data (scripts/build-locations.mjs):
  // those builds mark accounts with how their parcel was linked, or with a review reason. Until
  // then there is nothing for the Reports tab to list, so it stays hidden.
  const rebuilt = useMemo(
    () => (locations ?? []).some((l) => l.accounts.some((a) => a.parcelLink !== undefined || a.review)),
    [locations],
  );
  const approxCount = useMemo(
    () => (locations ?? []).reduce((t, l) => t + l.accounts.filter((a) => a.approx).length, 0),
    [locations],
  );
  const tabs = useMemo(() => TABS.filter((t) => t.id !== "reports" || rebuilt), [rebuilt]);
  // A link to a report in an app that has none yet opens the map.
  const shown: AppView = view === "reports" && locations && !rebuilt ? "map" : view;

  // Help topics quote the live counts, so build them from the loaded data.
  const helpTopics = useMemo(
    () =>
      buildHelpTopics({
        locations: locCount,
        accounts: acctCount,
        outside: outsideCount,
        approx: (locations ?? []).reduce((t, l) => t + l.accounts.filter((a) => a.approx).length, 0),
        rebuilt,
        hasParcels: Object.keys(parcels).length > 0,
      }),
    [locations, locCount, acctCount, outsideCount, rebuilt, parcels],
  );

  return (
    <HelpProvider topics={helpTopics} title={`Help: ${WATER.title}`}>
      <div id="header">
        <div className="header-left">
          <MainMenu
            view={shown}
            tabs={tabs}
            onViewChange={setView}
            baseMap={baseMap}
            onSetBaseMap={setBaseMap}
            boundaryVisible={boundaryVisible}
            onToggleBoundary={toggleBoundary}
          />
          <div className="title-block">
            <h1>&#128204; {WATER.title}</h1>
            <p>Interactive mapping of municipal water service accounts</p>
          </div>
        </div>
        <div className="meta">
          <HelpButton tone="dark" size="md" label="Help (press ?)" />
          <span className="meta-credit">
            <span>Created by:</span> Mike Costarella
          </span>
        </div>
      </div>

      <div id="stats-bar">
        {error ? (
          <div className="stat">
            <span style={{ color: "#F44336" }}>Error: {error}</span>
          </div>
        ) : (
          <>
            <div className="stat">
              <span className="label-full">Total Locations:</span>
              <span className="label-short">Locations:</span> <b>{locCount.toLocaleString()}</b>
            </div>
            <div className="stat">
              <span className="label-full">Total Accounts:</span>
              <span className="label-short">Accounts:</span> <b>{acctCount.toLocaleString()}</b>
            </div>
            {hasJurisdictions && (
              <div className="stat">
                <span className="label-full">Outside {WATER.place} limits:</span>
                <span className="label-short">Outside {WATER.place}:</span>{" "}
                <b style={{ color: "#E040FB" }}>
                  {outsideCount.toLocaleString()}
                </b>
              </div>
            )}
          </>
        )}
      </div>

      <div id="search-bar">
        <input
          type="text"
          value={query}
          placeholder="Search by account # or address..."
          onChange={(e) => {
            setQuery(e.target.value);
            setNoResult(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") doSearch();
          }}
        />
        <button onClick={doSearch} title="Find this account number or address" aria-label="Search">
          &#128269;<span className="btn-text"> Search</span>
        </button>
        <button className="clear" onClick={clearSearch} title="Clear the search and return the map to its starting view">
          Clear
        </button>
        <button
          type="button"
          className={`filter-toggle${filtersOpen ? " open" : ""}`}
          aria-expanded={filtersOpen}
          title={filtersOpen ? "Fold the Jurisdiction and Street filters away" : "Show the Jurisdiction and Street filters"}
          onClick={() => setFiltersOpen((o) => !o)}
        >
          Filters{filtersOn ? ` (${filtersOn})` : ""} <span className="filter-chevron" aria-hidden="true">&#9656;</span>
        </button>
        {noResult && <span className="search-msg">No accounts found matching: {query}</span>}
        <div className={`filter-fold${filtersOpen ? " open" : ""}`}>
        {hasJurisdictions && selectedJur && (
          <MultiSelectFilter
            label="Jurisdiction"
            noun="jurisdictions"
            options={jurOptions}
            selected={selectedJur}
            onChange={setSelectedJur}
          />
        )}
        {hasStreets && selectedStreets && (
          <MultiSelectFilter
            label="Street"
            noun="streets"
            options={streetOptions}
            selected={selectedStreets}
            onChange={setSelectedStreets}
            searchable
          />
        )}
        </div>
      </div>

      <nav className="tabs" role="tablist" aria-label="Views">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={shown === t.id}
            className={shown === t.id ? "active" : ""}
            title={t.hint}
            onClick={() => setView(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div id="map-wrap" className={shown !== "map" ? "hidden" : undefined}>
        <WaterMap
          baseMap={baseMap}
          locations={locations ?? []}
          onSelect={setSelected}
          onMapReady={onMapReady}
          boundaryVisible={boundaryVisible}
          selectedJurisdictions={activeJur}
          selectedStreets={activeStreets}
        />
        <Legend boundaryVisible={boundaryVisible} onToggleBoundary={toggleBoundary} showApprox={approxCount > 0} />
      </div>

      {shown === "list" && (
        <AccountTable
          locations={filtered}
          query={query}
          onSelect={setSelected}
        />
      )}

      {shown === "summary" && <JurisdictionSummary locations={filtered} />}

      {shown === "reports" && (
        <ReportsView locations={locations ?? []} unplaced={unplaced} report={route.report} query={route.query} onShowOnMap={showOnMap} />
      )}

      <AccountDialog location={selected} parcels={parcels} onClose={() => setSelected(null)} />

      <HelpDrawer />

      <BuildStamp />
    </HelpProvider>
  );
}
