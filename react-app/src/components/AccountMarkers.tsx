import { memo } from "react";
import { CircleMarker, Tooltip } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import type { WaterLocation } from "../types/account";
import { HOME_JURISDICTION } from "../types/account";
import { colorForCount, radiusForCount } from "../data/markerStyle";
import { tooltipHtml } from "../data/tooltip";
import { filterLocations } from "../data/filterLocations";

interface AccountMarkersProps {
  locations?: WaterLocation[];
  onSelect?: (loc: WaterLocation) => void;
  /**
   * Set of jurisdiction names to show. If undefined, jurisdiction is not
   * filtered.
   */
  selectedJurisdictions?: Set<string>;
  /**
   * Set of street names to show. If undefined, street is not filtered. A
   * location matches if ANY of its street names is selected.
   */
  selectedStreets?: Set<string>;
}

function isOutside(loc: WaterLocation): boolean {
  return !!loc.jurisdiction && loc.jurisdiction !== HOME_JURISDICTION;
}

/**
 * One CircleMarker per location, colored + sized by account count, grouped into
 * a MarkerClusterGroup. Out-of-city locations get a magenta ring. Locations are
 * filtered by jurisdiction and/or street via the shared filterLocations() — the
 * same predicate the list view uses, so map and table always agree.
 *
 * Wrapped in React.memo: rebuilding ~5,568 markers + the cluster tree is
 * expensive, so this must NOT re-render when unrelated app state (e.g. the
 * selected-location dialog) changes.
 */
function AccountMarkers({
  locations = [],
  onSelect,
  selectedJurisdictions,
  selectedStreets,
}: AccountMarkersProps) {
  const shown = filterLocations(locations, selectedJurisdictions, selectedStreets);

  return (
    <MarkerClusterGroup
      chunkedLoading
      maxClusterRadius={50}
      // A cluster click always zooms in. With spiderfy on, a click at the last
      // clustered zoom fanned the markers out on legs instead of zooming one
      // more step to where each location stands alone.
      spiderfyOnMaxZoom={false}
      showCoverageOnHover={false}
      // Clusters stop at zoom 16, the first zoom where the base map prints every
      // street name. At 17 (the old setting) the bubbles sat on the streets and
      // covered the names of a neighbourhood the reader was trying to read.
      disableClusteringAtZoom={16}
    >
      {shown.map((loc, i) => {
        const count = loc.accounts.length;
        const outside = isOutside(loc);
        return (
          <CircleMarker
            key={`${loc.lat},${loc.lon},${i}`}
            center={[loc.lat, loc.lon]}
            radius={radiusForCount(count)}
            pathOptions={{
              fillColor: colorForCount(count),
              // An approximate pin gets a dark dashed edge: the ordinary pale edge cannot be
              // seen dashed against a light base map. Outside the limits it stays magenta, dashed.
              color: outside ? "#E040FB" : loc.approx ? "#1a2733" : "rgba(255,255,255,0.6)",
              weight: outside || loc.approx ? 2.5 : 1.5,
              opacity: 1,
              fillOpacity: 0.85,
              dashArray: loc.approx ? "4 3" : undefined,
            }}
            eventHandlers={onSelect ? { click: () => onSelect(loc) } : undefined}
          >
            <Tooltip sticky offset={[12, 0]}>
              <span dangerouslySetInnerHTML={{ __html: tooltipHtml(loc) }} />
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MarkerClusterGroup>
  );
}

export default memo(AccountMarkers);
