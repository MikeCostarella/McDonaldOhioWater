import { WATER } from "../config/water";
import { useEffect, useRef, useState } from "react";
import { BASE_MAP_IDS, BASE_MAP_LABELS } from "../vendor/basemaps/basemaps";
import type { BaseMapId } from "../vendor/basemaps/basemaps";
import { useHelp } from "../vendor/help/HelpContext";
import { BOUNDARY_LAYERS } from "../data/boundaries";
import type { AppView } from "../routes";

const STATEHOUSE_HOME_URL = "https://mikecostarella.github.io/StatehouseHome/";
const GITHUB_REPO_URL = `https://github.com/MikeCostarella/${WATER.repo}`;

// Fleet standard (hub-links): every app links back to the hubs.
const HUB_LINKS: { label: string; url: string; hint: string }[] = [
  { label: "Ohio Counties Hub", url: "https://mikecostarella.github.io/OhioCounties/", hint: "Open the Ohio Counties hub: every county and its apps (new tab)" },
  { label: "MyWebSite", url: "https://mikecostarella.github.io/MyWebSite/", hint: "Open Mike Costarella\u2019s site, the index of all these apps (new tab)" },
  { label: "GitHub Repository", url: GITHUB_REPO_URL, hint: "Open this app\u2019s source code on GitHub (new tab)" },
  { label: "GitHub Actions", url: `${GITHUB_REPO_URL}/actions`, hint: "Open this app\u2019s build and deploy history on GitHub (new tab)" },
];

type SectionId = "views" | "layers" | "help" | "links";
type BoundaryId = "municipalities" | "townships";

interface MainMenuProps {
  view: AppView;
  /** The tabs this app shows (App hides Reports until the pins are rebuilt). */
  tabs: { id: AppView; label: string; hint: string }[];
  onViewChange: (view: AppView) => void;
  /** Base map choice and its setter (useBaseMap in App). */
  baseMap: BaseMapId;
  onSetBaseMap: (id: BaseMapId) => void;
  /** Boundary overlays, the same switches the legend shows. */
  boundaryVisible: Record<BoundaryId, boolean>;
  onToggleBoundary: (id: BoundaryId) => void;
}

/**
 * The fleet's hamburger accordion menu (FleetStandards: main-menu): Statehouse
 * Home first, then collapsible Views / Layers / Help / Links sections. The
 * accordion is ported from OhioLearningInstitutions' MainMenu; the shell
 * (button + dropdown) and its dark styling are this app's own.
 *
 * Opens on click; closes on a view or link pick, a click outside, or Escape.
 */
export default function MainMenu({
  view,
  tabs,
  onViewChange,
  baseMap,
  onSetBaseMap,
  boundaryVisible,
  onToggleBoundary,
}: MainMenuProps) {
  const [open, setOpen] = useState(false);
  // Which accordion sections are expanded. Views open by default.
  const [expanded, setExpanded] = useState<Set<SectionId>>(new Set(["views"]));
  const ref = useRef<HTMLDivElement | null>(null);
  const help = useHelp();

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggleSection = (id: SectionId) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const sec = (id: SectionId, label: string) => (
    <button
      type="button"
      className={`accordion-head${expanded.has(id) ? " open" : ""}`}
      onClick={() => toggleSection(id)}
      title={expanded.has(id) ? `Collapse the ${label} section` : `Expand the ${label} section`}
      aria-expanded={expanded.has(id)}
    >
      <span>{label}</span>
      <span className="accordion-chevron" aria-hidden="true">&#9656;</span>
    </button>
  );

  return (
    <div id="main-menu" ref={ref}>
      <button
        id="main-menu-btn"
        type="button"
        aria-label="Menu"
        aria-haspopup="true"
        aria-expanded={open}
        title={open ? "Close the menu" : "Open the menu: views, map layers, help and links"}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="menu-bars" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      {open && (
        <div id="main-menu-dropdown" role="menu">
          {/* Statehouse Home is always the first menu item (FleetStandards: statehouse-home). */}
          <a
            role="menuitem"
            className="menu-item menu-link"
            href={STATEHOUSE_HOME_URL}
            target="_blank"
            rel="noreferrer"
            title="Open Statehouse Home, the home page for all the Ohio apps (new tab)"
            onClick={() => setOpen(false)}
          >
            Statehouse Home &#8599;
          </a>

          {/* ---- VIEWS ---- */}
          {sec("views", "Views")}
          {expanded.has("views") && (
            <div className="accordion-body">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={view === t.id}
                  className={`menu-item${view === t.id ? " active" : ""}`}
                  title={t.hint}
                  onClick={() => {
                    onViewChange(t.id);
                    setOpen(false);
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {/* ---- LAYERS ---- */}
          {sec("layers", "Layers")}
          {expanded.has("layers") && (
            <div className="accordion-body">
              <div className="menu-section-label">Base map</div>
              {BASE_MAP_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={baseMap === id}
                  className={`menu-item${baseMap === id ? " active" : ""}`}
                  title={`Use ${BASE_MAP_LABELS[id]} as the map background`}
                  onClick={() => onSetBaseMap(id)}
                >
                  {BASE_MAP_LABELS[id]}
                </button>
              ))}
              <div className="menu-section-label">Boundaries</div>
              {BOUNDARY_LAYERS.map((def) => (
                <label
                  className="menu-check"
                  key={def.id}
                  title={`Draw or hide the ${def.label.toLowerCase()} boundary lines on the map`}
                >
                  <input
                    type="checkbox"
                    checked={boundaryVisible[def.id]}
                    onChange={() => onToggleBoundary(def.id)}
                  />
                  {def.label}
                </label>
              ))}
            </div>
          )}

          {/* ---- HELP ---- */}
          {sec("help", "Help")}
          {expanded.has("help") && (
            <div className="accordion-body">
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                title="Open the help pane at its list of topics (or press ? anywhere)"
                onClick={() => {
                  help.open();
                  setOpen(false);
                }}
              >
                Help topics
              </button>
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                title="Where this data comes from and how to report a correction"
                onClick={() => {
                  help.open("about-data");
                  setOpen(false);
                }}
              >
                About the data
              </button>
            </div>
          )}

          {/* ---- LINKS ---- */}
          {sec("links", "Links")}
          {expanded.has("links") && (
            <div className="accordion-body">
              {HUB_LINKS.map((l) => (
                <a
                  key={l.url}
                  role="menuitem"
                  className="menu-item menu-link"
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  title={l.hint}
                  onClick={() => setOpen(false)}
                >
                  {l.label} &#8599;
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
