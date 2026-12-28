import { useState } from "react";
import { copyToClipboard } from "../data/clipboard";
import { hashToQuery } from "../lib/reportLinks";
import { routeHash } from "../routes";

/** A link that opens the map on one account with its details showing, in the no-"#" form Copy link hands out. */
export function accountLink(acct: string): string {
  return `${location.origin}${location.pathname}${hashToQuery(routeHash({ view: "map", report: "review", account: acct }))}`;
}

/**
 * Copies a link to one account. Styled as a map-btn so it sits in the details
 * box's button row beside Open parcel and the Google Maps buttons.
 */
export default function CopyLinkButton({ acct }: { acct: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    if (await copyToClipboard(accountLink(acct))) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };
  return (
    <button
      type="button"
      className="map-btn btn-copy"
      onClick={onCopy}
      title="Copy a link that opens the map on this account with its details showing, to send to someone"
    >
      {copied ? "\u2713 Link copied" : "\uD83D\uDD17 Copy link"}
    </button>
  );
}
