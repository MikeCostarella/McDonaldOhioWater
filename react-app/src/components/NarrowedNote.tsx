/**
 * What is cutting a list down, in words, and one button to undo it. Shown above
 * the Accounts List and each report whenever the search or a filter is on, so
 * a short or empty list is never mistaken for the whole of it (a search left
 * over from the Map tab once made a 241-account report read "0 accounts").
 */
export interface Narrowing {
  /** The search box's text, trimmed; "" when it is empty. */
  search: string;
  /** The filters that are on, in words: "the Jurisdiction filter (12 of 13 ticked)". */
  filters: string[];
  /** Clear the search and tick every filter box. */
  showAll: () => void;
}

/** "the search \u201Cmain st\u201D and the Jurisdiction filter (12 of 13 ticked)"; "" when nothing is on. */
export function narrowedBy(n: Narrowing, withFilters = true): string {
  const parts = [...(n.search ? [`the search \u201C${n.search}\u201D`] : []), ...(withFilters ? n.filters : [])];
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

interface Props {
  narrowing: Narrowing;
  /** How many rows the list shows now, and how many it has with nothing narrowing it. */
  showing: number;
  of: number;
  /** "accounts" */
  noun: string;
  /** False where the filters do not apply (accounts with no pin): only the search is named. */
  withFilters?: boolean;
}

export default function NarrowedNote({ narrowing, showing, of, noun, withFilters = true }: Props) {
  const by = narrowedBy(narrowing, withFilters);
  if (!by) return null;
  return (
    <p className="narrowed-note" role="status">
      <b>
        Showing {showing.toLocaleString()} of {of.toLocaleString()} {noun}
      </b>
      , narrowed by {by}.{" "}
      <button
        type="button"
        className="link-button"
        title="Clear the search and tick every jurisdiction and street, so the whole list shows"
        onClick={narrowing.showAll}
      >
        Show all {of.toLocaleString()}
      </button>
    </p>
  );
}
