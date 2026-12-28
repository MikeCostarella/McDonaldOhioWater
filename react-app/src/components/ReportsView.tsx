import { useMemo, useState } from "react";
import type { WaterAccount, WaterLocation } from "../types/account";
import { REPORTS, routeHash, withoutSort, type ReportId } from "../routes";
import type { UnplacedAccount } from "../data/unplaced";
import NarrowedNote, { type Narrowing } from "./NarrowedNote";
import { queryLink, readSort, writeSort, type SortDir } from "../lib/reportLinks";

interface ReportsViewProps {
  locations: WaterLocation[];
  /** Every location, whatever the filters say: for "showing 13 of 241". */
  allLocations: WaterLocation[];
  /** The search and filters now on, and the way to turn them off. Rows are narrowed to the search, as the Accounts List is. */
  narrowing: Narrowing;
  /** Accounts with no pin at all (unplaced.json); the "Not on the map" report shows only when there are some. */
  unplaced: UnplacedAccount[];
  report: ReportId;
  /** The part of the address after "?": the filters and this report's sort. The sort lives there, not in state. */
  query: string;
  /** Show this account's location on the map and open its details. */
  onShowOnMap: (loc: WaterLocation) => void;
}

interface Row {
  acct: string;
  address: string;
  jurisdiction: string;
  issue: string;
  note: string;
  /** The pin to show; absent for an account that is not on the map. */
  loc?: WaterLocation;
}

interface Column {
  /** Link name: ?sortedby=<key>. Short, lower case. */
  key: "account" | "address" | "jurisdiction" | "issue" | "note";
  label: string;
  tip: string;
  get: (r: Row) => string;
}

const COLUMNS: Column[] = [
  { key: "account", label: "Account #", tip: "The water account number.", get: (r) => r.acct },
  { key: "address", label: "Address", tip: "The service address as the city's file writes it.", get: (r) => r.address },
  { key: "jurisdiction", label: "Jurisdiction (current pin)", tip: "The city or township the current pin sits in. It may change once the account is settled.", get: (r) => r.jurisdiction },
  { key: "issue", label: "Issue", tip: "Why this account's pin is not confirmed.", get: (r) => r.issue },
  { key: "note", label: "What the county data shows", tip: "What Trumbull County's address points and parcels say about this address, and the question to settle.", get: (r) => r.note },
];

const APPROX_ISSUE = "Pinned on the nearest known house number on its street.";
const APPROX_NOTE = "The street is in the county's data; this house number is not.";

/** Sort house numbers as numbers ("29 AMHERST" before "102 CRAVER"), then the rest as text. */
function compare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

/**
 * Reports tab. Built to the fleet's report-links standard (FleetStandards
 * STANDARDS.md, "Report links"): the report is in the address (#/report/<id>),
 * the sort is in the address (?sortedby=<column>&dir=up|down), the sorted column
 * is marked and named in words, and Copy link hands out a link with no "#".
 */
export default function ReportsView({ locations, allLocations, narrowing, unplaced, report, query, onShowOnMap }: ReportsViewProps) {
  const search = narrowing.search;
  // "Not on the map" is offered only when the data has such accounts; a link to it otherwise opens the first report.
  const reports = REPORTS.filter((r) => r.id !== "unplaced" || unplaced.length > 0);
  const def = reports.find((r) => r.id === report) ?? reports[0];
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);

  const base = useMemo<Row[]>(() => {
    const rows: Row[] = [];
    const text = search.trim().toLowerCase();
    const found = (acct: string, street: string) => !text || acct.toLowerCase().includes(text) || street.toLowerCase().includes(text);
    if (def.id === "unplaced") {
      for (const a of unplaced) {
        if (!found(a.acct, a.street)) continue;
        rows.push({ acct: a.acct, address: a.street, jurisdiction: "", issue: a.reason, note: "Not on the map: no pin could be set for this address." });
      }
      return rows.sort((x, y) => compare(x.address, y.address));
    }
    const want = (a: WaterAccount) => (def.id === "review" ? !!a.review : !!a.approx && !a.review);
    for (const loc of locations) {
      for (const a of loc.accounts) {
        if (!want(a) || !found(a.acct, a.street)) continue;
        rows.push({
          acct: a.acct,
          address: a.street,
          jurisdiction: loc.jurisdiction ?? "",
          issue: a.review ?? APPROX_ISSUE,
          note: a.reviewNote ?? (def.id === "approximate" ? APPROX_NOTE : ""),
          loc,
        });
      }
    }
    // The report's own order: by address, house numbers as numbers.
    return rows.sort((x, y) => compare(x.address, y.address));
  }, [locations, unplaced, search, def.id]);

  // How long the report is with nothing narrowing it.
  const fullCount = useMemo(() => {
    if (def.id === "unplaced") return unplaced.length;
    let n = 0;
    for (const loc of allLocations) for (const a of loc.accounts) if (def.id === "review" ? !!a.review : !!a.approx && !a.review) n += 1;
    return n;
  }, [allLocations, unplaced, def.id]);

  // The sort the link asks for. A column this report does not have means the report's own order.
  const asked = readSort(new URLSearchParams(query));
  const sortCol = asked ? COLUMNS.find((c) => c.key === asked.by) ?? null : null;
  const sortDir: SortDir = asked?.dir ?? "up"; // every column here is text: A to Z by default
  const rows = useMemo(() => {
    if (!sortCol) return base;
    const out = [...base].sort((x, y) => compare(sortCol.get(x), sortCol.get(y)));
    return sortDir === "down" ? out.reverse() : out;
  }, [base, sortCol, sortDir]);

  // The search and filters in the address carry over; only the sort is replaced.
  const go = (id: ReportId, sort = "") => {
    const q = new URLSearchParams(withoutSort(query));
    new URLSearchParams(sort).forEach((v, k) => q.set(k, v));
    window.location.hash = routeHash({ view: "reports", report: id, query: q.toString().replace(/%2C/g, ",").replace(/\+/g, "%20") });
  };
  const sortBy = (c: Column) => {
    const next: SortDir = sortCol?.key === c.key && sortDir === "up" ? "down" : "up";
    const q = new URLSearchParams();
    writeSort(q, { by: c.key, dir: next });
    go(def.id, q.toString());
  };
  const dirWords = (d: SortDir) => (d === "up" ? "A to Z" : "Z to A");
  const copyLink = () => {
    const done = (ok: boolean) => {
      setCopied(ok ? "yes" : "no");
      window.setTimeout(() => setCopied(null), 2500);
    };
    if (!navigator.clipboard) return done(false);
    navigator.clipboard.writeText(queryLink()).then(
      () => done(true),
      () => done(false),
    );
  };

  return (
    <div id="account-table-wrap" className="reports-view">
      <div className="report-picker" role="tablist" aria-label="Reports">
        {reports.map((r) => (
          <button
            key={r.id}
            type="button"
            role="tab"
            aria-selected={r.id === def.id}
            className={r.id === def.id ? "active" : ""}
            title={r.blurb}
            onClick={() => go(r.id)} // a new report drops the sort
          >
            {r.label}
          </button>
        ))}
        <button
          type="button"
          className="copy-link"
          title="Copy a link to this report, with its filters and sort, to send to someone. The link opens the report on whatever data the app holds that day."
          onClick={copyLink}
        >
          {copied === "yes" ? "Link copied" : copied === "no" ? "Copy failed" : "Copy link"}
        </button>
      </div>
      <div className="table-caption">
        <b>
          {def.label}: {rows.length.toLocaleString()}
          {rows.length < fullCount ? ` of ${fullCount.toLocaleString()}` : ""} {rows.length === 1 && rows.length === fullCount ? "account" : "accounts"}.
        </b>{" "}
        {def.blurb}
      </div>
      {rows.length < fullCount && (
        <NarrowedNote narrowing={narrowing} showing={rows.length} of={fullCount} noun="accounts" withFilters={def.id !== "unplaced"} />
      )}
      <p className="sort-note" role="status">
        {sortCol ? (
          <>
            Sorted by <b>{sortCol.label}</b>, {dirWords(sortDir)}.{" "}
            <button type="button" className="link-button" title="Go back to the report's own order (by address)" onClick={() => go(def.id)}>
              Back to the report's own order
            </button>
          </>
        ) : (
          <>In the report's own order: by address. Click a heading to sort by it.</>
        )}
      </p>
      <div className="table-scroll">
        <table id="account-table" className="report-table">
          <thead>
            <tr>
              <th className="num" title="Place in the list on screen. It re-numbers when the list is sorted.">
                #
              </th>
              {COLUMNS.map((c) => {
                const active = sortCol?.key === c.key;
                return (
                  <th
                    key={c.key}
                    className={active ? "sorted" : ""}
                    aria-sort={active ? (sortDir === "up" ? "ascending" : "descending") : "none"}
                    title={
                      active
                        ? `${c.tip} The list is sorted by this column now, ${dirWords(sortDir)}. Click to turn it around.`
                        : `${c.tip} Click to sort the list by this column, A to Z.`
                    }
                    onClick={() => sortBy(c)}
                  >
                    {c.label}
                    {active && <span className="sort-caret"> {sortDir === "up" ? "\u25B2" : "\u25BC"}</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={r.acct}
                className={r.loc ? undefined : "no-pin"}
                title={r.loc ? "Show this account on the map and open its details" : "This account is not on the map"}
                onClick={r.loc ? () => onShowOnMap(r.loc as WaterLocation) : undefined}
              >
                <td className="num" data-label="#">{i + 1}</td>
                {COLUMNS.map((c) => (
                  <td key={c.key} data-label={c.label} className={`${c.key === "issue" || c.key === "note" ? "wrap" : ""}${sortCol?.key === c.key ? " sorted-col" : ""}`}>
                    {c.get(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
