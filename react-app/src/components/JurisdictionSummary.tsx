import { LIMITS } from "../config/water";
import { useMemo } from "react";
import type { WaterLocation } from "../types/account";
import { HOME_JURISDICTION } from "../types/account";

interface JurisdictionSummaryProps {
  /** Already filtered by jurisdiction/street (same set the map and list show). */
  locations: WaterLocation[];
}

interface Row {
  name: string;
  locations: number;
  accounts: number;
}

const pct = (part: number, whole: number) =>
  whole ? `${((part / whole) * 100).toFixed(1)}%` : "\u2014";

/**
 * Summary tab: service locations and accounts counted by the city or township
 * each location sits in, with the inside / outside split underneath.
 * This is the app's "County Summary" equivalent (fleet view tabs). It obeys
 * the same Jurisdiction and Street filters as the map and the list.
 */
export default function JurisdictionSummary({ locations }: JurisdictionSummaryProps) {
  const { rows, total, outside } = useMemo(() => {
    const m = new Map<string, Row>();
    for (const loc of locations) {
      const name = loc.jurisdiction ?? "Unassigned";
      const row = m.get(name) ?? { name, locations: 0, accounts: 0 };
      row.locations += 1;
      row.accounts += loc.accounts.length;
      m.set(name, row);
    }
    const rows = [...m.values()].sort((a, b) => b.accounts - a.accounts);
    const total = rows.reduce(
      (t, r) => ({ locations: t.locations + r.locations, accounts: t.accounts + r.accounts }),
      { locations: 0, accounts: 0 },
    );
    const outside = rows
      .filter((r) => r.name !== HOME_JURISDICTION)
      .reduce(
        (t, r) => ({ locations: t.locations + r.locations, accounts: t.accounts + r.accounts }),
        { locations: 0, accounts: 0 },
      );
    return { rows, total, outside };
  }, [locations]);

  return (
    <div id="account-table-wrap">
      <div className="table-caption">
        Locations and accounts by the jurisdiction each service location sits in. The Jurisdiction
        and Street filters above apply here too.
      </div>
      <div className="table-scroll">
        <table id="account-table" className="summary-table">
          <thead>
            <tr>
              <th title="The city or township the service location sits in, by its map position">Jurisdiction</th>
              <th className="num" title="Service locations (one map marker each)">Locations</th>
              <th className="num" title="Water accounts; a location can hold more than one">Accounts</th>
              <th className="num" title="This jurisdiction's share of the accounts listed here">Share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className={r.name !== HOME_JURISDICTION ? "outside" : ""}>
                <td>{r.name}</td>
                <td className="num">{r.locations.toLocaleString()}</td>
                <td className="num">{r.accounts.toLocaleString()}</td>
                <td className="num">{pct(r.accounts, total.accounts)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Outside {HOME_JURISDICTION} {LIMITS}</td>
              <td className="num">{outside.locations.toLocaleString()}</td>
              <td className="num">{outside.accounts.toLocaleString()}</td>
              <td className="num">{pct(outside.accounts, total.accounts)}</td>
            </tr>
            <tr>
              <td>Total</td>
              <td className="num">{total.locations.toLocaleString()}</td>
              <td className="num">{total.accounts.toLocaleString()}</td>
              <td className="num">{pct(total.accounts, total.accounts)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
