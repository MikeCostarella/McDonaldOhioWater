import { LIMITS, WATER } from "../config/water";
import { useEffect } from "react";
import type { WaterLocation } from "../types/account";
import { HOME_JURISDICTION } from "../types/account";
import CopyCoordsButton from "./CopyCoordsButton";
import CopyLinkButton from "./CopyLinkButton";
import { dollars, landUseLabel, legislatorsUrl, openParcelUrl, type ParcelIndex } from "../data/parcels";

interface AccountDialogProps {
  /** The selected location, or null when the dialog is closed. */
  location: WaterLocation | null;
  /** County parcel facts by parcel number (parcels.json). */
  parcels: ParcelIndex;
  onClose: () => void;
}

/**
 * Detail modal shown when a marker is clicked. Lists every account at the
 * location with address, coordinates, and Google Maps / Directions links.
 * Each account linked to a county parcel also shows that parcel's land use,
 * acreage, values and last sale, with a link into TrumbullCountyParcels. No
 * owner name is shown or stored.
 *
 * Closes on the X button, a backdrop click, or the Escape key.
 */
export default function AccountDialog({ location, parcels, onClose }: AccountDialogProps) {
  // Escape-to-close, registered only while the dialog is open.
  useEffect(() => {
    if (!location) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [location, onClose]);

  if (!location) return null;

  const accts = location.accounts;
  const title =
    accts.length === 1 ? "Account Details" : `${accts.length} Accounts at this Location`;
  const outside =
    location.jurisdiction && location.jurisdiction !== HOME_JURISDICTION;
  // Where every account on a pin carries the same note (a mall's units), it is said once at the
  // top of the box and not on each of 144 cards.
  const sharedNote =
    accts.length > 1 && accts[0].approxNote && accts.every((a) => !a.review && a.approxNote === accts[0].approxNote)
      ? accts[0].approxNote
      : null;

  return (
    <div
      id="dialog-overlay"
      className="active"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div id="dialog">
        <div id="dialog-header">
          <h2 id="dialog-title">{title}</h2>
          <button id="dialog-close" onClick={onClose} aria-label="Close">
            &#x2715;
          </button>
        </div>
        {location.jurisdiction && (
          <div className={`dialog-jurisdiction${outside ? " outside" : ""}`}>
            {outside ? "⚑ " : ""}
            Jurisdiction: <b>{location.jurisdiction}</b>
            {outside ? ` (outside ${WATER.place} ${LIMITS})` : ""}
          </div>
        )}
        {sharedNote && (
          <div className="acct-approx dialog-shared-note">
            &#8776; Approximate location, all {accts.length} accounts. {sharedNote} No county parcel is linked: the pin is not on
            each account's own address.
          </div>
        )}
        <div id="dialog-body">
          {accts.map((a) => {
            const gmapQ = encodeURIComponent(
              `${a.street}, ${a.city}, ${a.state} ${a.zip}`,
            );
            const gmapLink = `https://www.google.com/maps/search/?api=1&query=${gmapQ}`;
            const dirLink = `https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lon}`;
            const parcel = a.parcel ? parcels[a.parcel] : undefined;
            // Parcel facts exist only once the pins have been rebuilt from county data.
            const hasParcels = Object.keys(parcels).length > 0;
            const parcelUrl = a.parcel ? openParcelUrl(a.parcel, a.lat, a.lon) : null;
            const legisUrl = legislatorsUrl(a.lat, a.lon, `${a.street}, ${a.city}`.replace(/\s+/g, " ").trim());

            return (
              <div className="acct-card" key={a.acct}>
                <div className="acct-num">&#128200; Account #{a.acct}</div>
                <div className="acct-row">
                  <span className="label">Address:</span>
                  {a.street}
                </div>
                <div className="acct-row">
                  <span className="label">City/State:</span>
                  {a.city}, {a.state} {a.zip}
                </div>
                {a.approx && !sharedNote && (
                  <div
                    className="acct-approx"
                    title="This address is not in the county's address points, so the pin is on the nearest known house number on the same street, or on an earlier position nobody has confirmed. The jurisdiction shown follows the pin."
                  >
                    &#8776; Approximate location.{" "}
                    {a.review
                      ? `Needs review: ${a.review} The pin is an earlier position nobody has confirmed.${a.reviewNote ? ` ${a.reviewNote}` : ""}`
                      : a.approxNote ?? "This address could not be placed exactly, so the pin is on the nearest known house number on the same street."}
                  </div>
                )}
                <div className="coord-block">
                  <div className="coord-vals">
                    <div className="acct-row">
                      <span className="label">Latitude:</span>
                      {a.lat.toFixed(6)}
                    </div>
                    <div className="acct-row">
                      <span className="label">Longitude:</span>
                      {a.lon.toFixed(6)}
                    </div>
                  </div>
                  <CopyCoordsButton lat={a.lat} lon={a.lon} label="Copy" />
                </div>
                {a.parcel && parcel && (
                  <div className="parcel-block">
                    <div
                      className="parcel-head"
                      title="The county parcel this account sits on, from the Trumbull County Auditor's records. Owner names are not shown here."
                    >
                      County parcel {a.parcel}
                    </div>
                    {a.parcelLink && a.parcelLink !== "address" && (
                      <div
                        className="parcel-note"
                        title={
                          a.parcelLink === "nearest"
                            ? "The county has no parcel under this exact house number. This is the parcel on the same street at the pin: an apartment building, plaza or double recorded under another number."
                            : "The county lists this house number on a different street at this spot, usually a corner lot addressed on the side street."
                        }
                      >
                        {a.parcelLink === "nearest"
                          ? `Nearest parcel on this street, listed by the county as ${parcel.f}.`
                          : `Corner lot: the county lists it as ${parcel.f}.`}
                      </div>
                    )}
                    <div className="acct-row" title="The county's land-use class for the parcel, with its three-digit Ohio code">
                      <span className="label">Land use:</span>
                      {landUseLabel(parcel.u)}
                    </div>
                    <div className="acct-row" title="Size of the parcel in acres">
                      <span className="label">Acres:</span>
                      {/* The county records 0 for some parcels; that is "not recorded", not a zero-acre lot. */}
                      {parcel.a ? parcel.a.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "\u2014"}
                    </div>
                    <div className="acct-row" title="The Auditor's market value: land plus buildings">
                      <span className="label">Market value:</span>
                      {dollars(parcel.tm)}
                      {parcel.lm != null && parcel.bm != null && (
                        <span className="parcel-sub">
                          {" "}
                          (land {dollars(parcel.lm)}, building {dollars(parcel.bm)})
                        </span>
                      )}
                    </div>
                    <div className="acct-row" title="The date of the parcel's last recorded sale">
                      <span className="label">Last sale:</span>
                      {parcel.s || "\u2014"}
                    </div>
                  </div>
                )}
                {hasParcels && !a.parcel && !sharedNote && (
                  <div
                    className="parcel-note parcel-none"
                    title="An account is linked to a county parcel only when a parcel at the pin is recorded under the account's house number, or is plainly the same building. Otherwise no parcel is shown rather than a doubtful one."
                  >
                    {a.approx
                      ? "No county parcel linked: this pin is not on the account's own address."
                      : "No county parcel linked: no parcel near this pin is recorded under this house number."}
                  </div>
                )}
                <div className="btn-row">
                  {parcelUrl && (
                    <a
                      className="map-btn btn-parcel"
                      href={parcelUrl}
                      target="_blank"
                      rel="noreferrer"
                      title={`Open this parcel in the ${WATER.county} County Parcels app (new tab)`}
                    >
                      &#127969; Open parcel
                    </a>
                  )}
                  {legisUrl && (
                    <a
                      className="map-btn btn-legis"
                      href={legisUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="Open the Ohio Legislation app on this spot: its state representative and state senator, and the bills they sponsored in the Ohio General Assembly"
                    >
                      &#127963; State Legislators
                    </a>
                  )}
                  <a
                    className="map-btn btn-gmap"
                    href={gmapLink}
                    target="_blank"
                    rel="noreferrer"
                  >
                    &#128205; View on Google Maps
                  </a>
                  <a
                    className="map-btn btn-dir"
                    href={dirLink}
                    target="_blank"
                    rel="noreferrer"
                  >
                    &#128663; Get Directions
                  </a>
                  <CopyLinkButton acct={a.acct} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
