/**
 * water-settings.mjs - everything build-locations.mjs needs to know about THIS
 * water system. The four water apps share build-locations.mjs; this file is
 * the only part of the rebuild that differs between them.
 */
export default {
  repo: "McDonaldOhioWater",
  /** The jurisdiction the supplier sits in. */
  home: "McDonald",
  /** Jurisdictions this water system is expected to serve; a match anywhere else is listed for a look. */
  expected: ["McDonald", "Weathersfield Township"],
  /** Service area box: McDonald with Weathersfield Township (Mineral Ridge, the Niles edge) around it. */
  box: { lat0: 41.10, lat1: 41.215, lon0: -80.80, lon1: -80.66 },
  /**
   * Geographies to try. The row's own ZIP is tried first (this export carries a
   * real city and ZIP on each row), then the rest in this order.
   */
  geos: [
    { city: "MC DONALD", zip: "44437" },
    { city: "MINERAL RIDGE", zip: "44440" },
    { city: "NILES", zip: "44446" },
    { city: "GIRARD", zip: "44420" },
    { city: "YOUNGSTOWN", zip: "44509" },
  ],
  /** The account export in ../Data, newest by name. */
  exportPattern: /^McDonald Ohio - Water Accounts.*\.xlsx$/i,
  /**
   * Which export column feeds each field. Only these columns are read:
   * "Site Name" (the customer) and the Geocodio columns are never touched.
   */
  columns: {
    account: "Service Line ID",
    location: "Street Address",
    number: "Street Number",
    streetName: "Street Name",
    status: null,
    city: "City",
    state: "State",
    zip: "Zip Code",
  },
  /** Status written when the export has no status column. */
  defaultStatus: "",
  /**
   * Street names the export spells differently from the county's address
   * points. Add one only after checking that the county has no street by the
   * export's spelling and the house numbers fall inside the county street's range.
   */
  streetAliases: {
    // Checked 28 Dec 2026: the county has FOUR MILE RUN RD (14 points, 3726-3943, McDonald 44437,
    // Weathersfield Township) and nothing spelled "4 MILE RUN".
    "4 MILE RUN RD": "FOUR MILE RUN RD",
  },
  /**
   * This export carries a real city and ZIP on each row, so a house-number
   * match in the row's own ZIP stands over a closer spelling in another town.
   */
  trustRowZip: true,
};
