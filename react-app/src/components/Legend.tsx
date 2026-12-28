import { LIMITS, WATER } from "../config/water";
import { useEffect, useState } from "react";
import { DENSITY_LEGEND } from "../data/markerStyle";
import { BOUNDARY_LAYERS } from "../data/boundaries";

interface LegendProps {
  boundaryVisible: { municipalities: boolean; townships: boolean };
  onToggleBoundary: (id: "municipalities" | "townships") => void;
  /** Show the "Approximate location" row: only once the pins are rebuilt and some are marked so. */
  showApprox?: boolean;
}

/**
 * Bottom-right key. Shows the "Account Density" color ramp plus a "Boundaries"
 * section with toggles for the municipal and township outlines. Collapsible.
 */
export default function Legend({ boundaryVisible, onToggleBoundary, showApprox = false }: LegendProps) {
  // Start collapsed on phones (same 640px breakpoint as the mobile CSS) so the
  // legend doesn't cover a large share of the map; open by default on desktop.
  const [collapsed, setCollapsed] = useState(
    () => window.matchMedia("(max-width: 640px)").matches,
  );

  // Fold the legend when the window is narrowed to phone width after loading
  // (a resized desktop window, or a rotated phone), so it never covers the map.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setCollapsed(true);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <div id="legend" className={collapsed ? "collapsed" : ""}>
      <div
        id="legend-header"
        onClick={() => setCollapsed((c) => !c)}
        title={
          collapsed
            ? "Show the legend: what the marker colours mean, and the boundary line switches"
            : "Fold the legend away to see more of the map"
        }
      >
        <span>Account Density</span>
        <span id="legend-toggle">{collapsed ? "\u25B2" : "\u25BC"}</span>
      </div>
      {!collapsed && (
        <div id="legend-body">
          {DENSITY_LEGEND.map((row) => (
            <div
              className="legend-row"
              key={row.label}
              title={`Marker colour for a service location holding: ${row.label.toLowerCase()}. Larger circles hold more accounts; a magenta ring marks a location outside ${WATER.place} ${LIMITS}.`}
            >
              <span className="legend-dot" style={{ background: row.color }} />
              {row.label}
            </div>
          ))}

          <div
            className="legend-row"
            title={`A marker with a magenta ring is a service location outside ${WATER.place} ${LIMITS}, in ${WATER.beyond}.`}
          >
            <span className="legend-dot legend-ring-outside" />
            Outside {LIMITS}
          </div>
          {showApprox && (
            <div
              className="legend-row"
              title="A marker with a dashed edge is only approximately placed: its address is not in the county's address points, so the pin is on the nearest known house number or an unconfirmed earlier position."
            >
              <span className="legend-dot legend-ring-approx" />
              Approximate location
            </div>
          )}

          <div className="legend-subhead">Boundaries</div>
          {BOUNDARY_LAYERS.map((def) => (
            <label
              className="legend-toggle-row"
              key={def.id}
              title={`Draw or hide the ${def.label.toLowerCase()} boundary lines on the map. They show where ${WATER.place}'s ${LIMITS} end and the townships begin.`}
            >
              <input
                type="checkbox"
                checked={boundaryVisible[def.id]}
                onChange={() => onToggleBoundary(def.id)}
              />
              <span
                className="legend-line"
                style={{
                  borderTopColor: def.color,
                  borderTopStyle: def.dashArray ? "dashed" : "solid",
                }}
              />
              {def.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
