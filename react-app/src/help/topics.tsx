import type { HelpTopic } from "../vendor/help/help";
import { HelpLink } from "../vendor/help/HelpButton";
import { UPDATE_RECIPIENT_EMAIL } from "../config/contact";
import { LIMITS, WATER } from "../config/water";

/**
 * This app's help topics, in the order the help pane shows them. To add help:
 * add an object here (id, group, title, body) and, if a control should lead
 * to it, put <HelpButton topic="<id>" /> beside that control.
 */
export function buildHelpTopics(counts: {
  locations: number;
  accounts: number;
  outside: number;
  approx: number;
  /** True once the pins have been rebuilt from county data (the Reports tab and approximate pins exist). */
  rebuilt: boolean;
  /** True when parcel facts are loaded (the details box has a County parcel section). */
  hasParcels: boolean;
}): HelpTopic[] {
  const n = (v: number) => (v ? v.toLocaleString() : "\u2014");
  const { rebuilt, hasParcels } = counts;
  // Topics about features this app does not have yet are left out, and so are links to them.
  const only = (ids: string[]) => ids.filter((id) => (id !== "reports" || rebuilt) && (id !== "parcel" || hasParcels));

  const topics: HelpTopic[] = [
    // ---------------- Getting started ----------------
    {
      id: "overview",
      group: "Getting started",
      title: "What this app is",
      keywords: ["about", WATER.place.toLowerCase(), "water"],
      body: (
        <>
          <p>
            The {WATER.supplier}'s municipal water service accounts on a map: <b>{n(counts.accounts)}</b> accounts at{" "}
            <b>{n(counts.locations)}</b> service locations, one marker per location. <b>{n(counts.outside)}</b> of the
            accounts sit outside {WATER.place}'s {LIMITS}, mostly in {WATER.beyond}.
          </p>
          <p>
            Use <HelpLink topic="search">search</HelpLink> and the <HelpLink topic="filters">filters</HelpLink> to find
            accounts, and click any marker or list row for its details. No customer names are shown or stored in this
            app.
          </p>
        </>
      ),
      related: ["views", "about-data"],
    },
    {
      id: "views",
      group: "Getting started",
      title: "Map, Accounts List and Jurisdiction Summary",
      keywords: ["tabs", "table", "link", "url"],
      body: (
        <>
          <p>
            The tabs under the search bar switch between the <b>Map</b>, the <b>Accounts List</b> (one sortable row per
            account) and the <b>Jurisdiction Summary</b> (locations and accounts counted by city or township). The same
            three choices are in the menu under Views.
          </p>
          {rebuilt && (
            <p>
              The fourth tab, <HelpLink topic="reports">Reports</HelpLink>, lists the accounts that still need a look.
            </p>
          )}
          <p>
            <b>Copy link</b>, beside Clear, copies a link to exactly what is on screen: the tab, the search and the
            Jurisdiction and Street filters. An account's details have their own <b>Copy link</b>, which opens the map
            on that account. A link holds the question, not the answer: it opens on whatever data the app has that
            day.
          </p>
          <p>
            Each tab has its own address, so a link opens straight on it: <code>#/view/map</code>,{" "}
            <code>#/view/list</code>, <code>#/view/summary</code>
            {rebuilt && (
              <>
                , <code>#/view/reports</code>
              </>
            )}
            .
          </p>
        </>
      ),
      related: ["list", "summary"],
    },

    // ---------------- Finding accounts ----------------
    {
      id: "search",
      group: "Finding accounts",
      title: "Search",
      keywords: ["account number", "address", "find"],
      body: (
        <p>
          Type an account number or street address in the search box. <b>On the map</b>, press Search (or Enter) to fly
          to and open a single match, or to frame all the matches when there are several. <b>In the Accounts List</b>,
          the rows narrow as you type. <b>Clear</b> resets the search.
        </p>
      ),
      related: ["filters"],
    },
    {
      id: "filters",
      group: "Finding accounts",
      title: "Jurisdiction and Street filters",
      keywords: ["township", "dropdown"],
      body: (
        <p>
          <b>Jurisdiction</b> and <b>Street</b> are multi-select dropdowns with a count beside each choice; the Street
          filter has its own search box. They combine with each other and apply to the map, the Accounts List and the
          Jurisdiction Summary at once.
        </p>
      ),
      related: ["search", "summary"],
    },

    // ---------------- Views ----------------
    {
      id: "map",
      group: "Views",
      title: "The map and its legend",
      keywords: ["markers", "density", "cluster", "boundaries", "aerial", "base map"],
      body: (
        <>
          <p>
            Each circle is one service location, coloured and sized by how many accounts share it; the{" "}
            <b>Account Density</b> legend gives the steps (single, 2–4, 5–9, 10+). Nearby markers cluster when zoomed
            out and separate as you zoom in; clicking a cluster zooms in on it. Locations outside the {LIMITS} carry
            a magenta ring{counts.approx > 0 && (
              <>
                , and a dashed edge marks an <HelpLink topic="about-data">approximate location</HelpLink>
              </>
            )}
            .
          </p>
          <p>
            The legend's check boxes draw the <b>Municipalities</b> and <b>Townships</b> boundary lines. The menu's
            Layers section has the same switches and the base map choice (Streets, Aerial, Aerial + labels).
          </p>
        </>
      ),
      related: ["details", "location"],
    },
    {
      id: "list",
      group: "Views",
      title: "Accounts List",
      keywords: ["table", "sort", "columns"],
      body: (
        <p>
          A sortable table with one row per account: account number, address, city, state, zip, jurisdiction and
          coordinates. Click a column heading to sort and again to reverse; click a row to open that location's
          details. Accounts outside the {LIMITS} have a magenta edge, matching the map ring.
        </p>
      ),
      related: ["details", "filters"],
    },
    {
      id: "summary",
      group: "Views",
      title: "Jurisdiction Summary",
      keywords: ["counts", "outside", "share", "township"],
      body: (
        <p>
          Locations and accounts counted by the city or township each location sits in, with the share of accounts and
          an "Outside {WATER.place} {LIMITS}" line. It follows the Jurisdiction and Street filters, so filtering to one
          street shows how that street splits between jurisdictions.
        </p>
      ),
      related: ["filters", "about-data"],
    },
    {
      id: "reports",
      group: "Views",
      title: "Reports",
      keywords: ["review", "approximate", "issue", "sort", "copy link", "unplaced"],
      body: (
        <>
          <p>
            <b>Accounts to review</b> lists the accounts the rebuild could not place with confidence. Each row gives
            the account, its address, the jurisdiction of its current pin, the issue, and what the county's address
            data shows. <b>Approximate pins</b> lists the accounts pinned on the nearest known house number on their
            street. Where the supplier's list has accounts that could not be put on the map at all, a third report,{" "}
            <b>Not on the map</b>, lists them; they are not counted in the totals.
          </p>
          <p>
            Click a heading to sort by it and again to turn it around; the line above the table says the order in
            words. Click a row to go to that pin on the map with its details open. The search and the Jurisdiction and Street
            filters narrow the reports as they narrow the Accounts List, and a copied link carries them.
          </p>
          <p>
            <b>Copy link</b> copies a link to the report with its sort, for example{" "}
            <code>?report=review&amp;sortedby=address&amp;dir=up</code>. The link holds the question, not the answer: it
            opens the report on whatever data the app has that day.
          </p>
        </>
      ),
      related: ["about-data", "views"],
    },
    {
      id: "details",
      group: "Views",
      title: "Account details",
      keywords: ["dialog", "google maps", "directions", "copy coordinates"],
      body: (
        <p>
          Clicking a marker or a list row shows the accounts at that location: address, jurisdiction and coordinates,
          with buttons to copy the coordinates, see the address on Google Maps, or get directions. Accounts outside{" "}
          {WATER.place} {LIMITS} are flagged.
          {hasParcels && (
            <>
              {" "}
              Most accounts also show their <HelpLink topic="parcel">county parcel</HelpLink>.
            </>
          )}
        </p>
      ),
      related: only(["parcel", "map", "list"]),
    },
    {
      id: "parcel",
      group: "Views",
      title: "County parcel",
      keywords: ["auditor", "land use", "value", "acres", "sale", "property", "owner"],
      body: (
        <>
          <p>
            Each account is linked to the {WATER.county} County parcel it sits on, by its house number and street. The
            details box shows the parcel number, its land-use class, acreage, the Auditor's market value (land and
            building) and the date of its last sale. <b>Open parcel</b> opens that parcel in the {WATER.county} County
            Parcels app.
          </p>
          <p>
            A yellow line under the parcel number means the link is less direct: a corner lot the county lists on the
            side street, or the nearest parcel on the same street where one parcel holds several addresses. Accounts
            with an approximate pin, and a few the county has no matching parcel for, show no parcel.
          </p>
          <p>Owner names are not shown or stored in this app.</p>
        </>
      ),
      related: ["details", "about-data"],
    },
    {
      id: "location",
      group: "Views",
      title: "Your location",
      keywords: ["you are here", "gps", "locate"],
      body: (
        <p>
          The app does not look up where you are unless you ask. Press the round locate button at the bottom left of
          the map and your browser asks permission; the map then shows a "You are here" marker and flies to it. Click
          the marker for your accuracy, coordinates and the jurisdiction you are standing in. Press the button again
          to re-centre on yourself.
        </p>
      ),
      related: ["map"],
    },

    // ---------------- About ----------------
    {
      id: "about-data",
      group: "About",
      title: "About the data",
      keywords: ["source", "accuracy", "correction", "geocode", "error", "contact"],
      body: (
        <>
          {rebuilt ? (
            <>
              <p>
                The accounts come from a {WATER.supplier} water account export. Each address is placed on the map from{" "}
                {WATER.county} County's own address points and parcels, and each location's jurisdiction is then worked
                out from its pin against the city, village and township boundaries (U.S. Census).
              </p>
              <p>
                <b>{n(counts.approx)} accounts have an approximate pin.</b> Their address is not in the county's address
                data, so the pin sits on the nearest known house number on the same street, or on an earlier position
                nobody has confirmed. They have a dashed edge on the map and a note in their details, and the
                jurisdiction shown for them follows the pin.
              </p>
              <p>
                City and ZIP are the post office's for that address, so an account outside {WATER.place} can carry a
                neighbouring town's name and still be on {WATER.place} water.
              </p>
            </>
          ) : (
            <>
              {WATER.firstBuild === "parcels" ? (
                <>
                  <p>
                    The accounts come from a {WATER.supplier} water account list. Each address was matched to a{" "}
                    {WATER.county} County parcel and pinned there, and each location's jurisdiction was then worked
                    out from its map position against U.S. Census boundaries.
                  </p>
                  <p>
                    <b>{n(counts.approx)} accounts have an approximate pin.</b> Their exact house number was not
                    found, so the pin sits on the nearest known house number on the same street. Their details say
                    so, and they have a dashed edge on the map.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    The accounts come from a {WATER.supplier} water account export. Each address was placed on the map
                    by a geocoder, and each location's jurisdiction was then worked out from its map position against
                    U.S. Census boundaries.
                  </p>
                  <p>
                    <b>Some pins are approximate.</b> Where an address could not be placed exactly, a pin can sit away
                    from its address, and a misplaced pin can also put an account in the wrong jurisdiction. A rebuild
                    of the locations against the county's own address points is planned.
                  </p>
                </>
              )}
            </>
          )}
          <p>
            To report a correction, write to <a href={`mailto:${UPDATE_RECIPIENT_EMAIL}`}>{UPDATE_RECIPIENT_EMAIL}</a>{" "}
            with the account number or address.
          </p>
        </>
      ),
      related: ["overview"],
    },
    {
      id: "install",
      group: "About",
      title: "Install and offline use",
      keywords: ["pwa", "home screen", "update"],
      body: (
        <p>
          This is an installable app. Add it to your home screen or desktop from the browser's menu; the data and the
          map tiles you have viewed stay available offline. A new version loads by itself the next time the app is
          opened or brought back to the front.
        </p>
      ),
    },
  ];
  return topics
    .filter((t) => (t.id !== "reports" || rebuilt) && (t.id !== "parcel" || hasParcels))
    .map((t) => (t.related ? { ...t, related: only(t.related) } : t));
}
