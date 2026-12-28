#!/usr/bin/env node
/**
 * build-locations.mjs - place every water account on the map from the
 * county's own address data, instead of the outside geocoder the first build used.
 *
 * REPORTS BY DEFAULT and writes nothing to the app; pass --apply to write
 * react-app/public/data/locations.json.
 *
 *   PowerShell:
 *   cd C:\projects\<Repo>\react-app; node scripts/build-locations.mjs            # report only
 *   cd C:\projects\<Repo>\react-app; node scripts/build-locations.mjs --apply    # write locations.json
 *
 * Reads
 *   scripts/water-settings.mjs                               this water system's settings (home, service
 *                                                            box, export columns, street aliases)
 *   ../Data/<the account export named in the settings>       the supplier's account export (the authority
 *                                                            for which accounts exist and their addresses)
 *   ../../TrumbullCountyAddressPoints/react-app/public/data/address-points.json
 *   ../../TrumbullCountyParcels/react-app/public/data/parcels.json
 *   ../../OhioJurisdictions/react-app/public/data/counties/trumbull.json (+ mahoning.json)
 *   ../tools/address-fixes.csv                               hand fixes, optional (see below)
 *   public/data/locations.json                               the current pins, to compare against
 *
 * The matcher is the fleet's shared address-match library (vendored under
 * scripts/vendor/address-match; source of truth in FleetShareableCodeComponents).
 * Only address points and parcels inside the service area are indexed, so a
 * same-named street in Warren or Hubbard cannot win. Each account ends up as
 *
 *   placed       on an address point or parcel with that number and street
 *   approximate  on the nearest known number on the same street (tier "street")
 *   review       nothing matched: it keeps its current pin, marked approximate
 *
 * Jurisdiction comes from the new pin's position against the OhioJurisdictions
 * boundaries (a city or village wins over the township around it).
 *
 * Hand fixes: tools/address-fixes.csv, columns account,address,lat,lon,note.
 * A row with lat and lon puts the pin there. A row with an address is matched
 * in place of the city's address. Work from tools/reports/build-locations.csv.
 *
 * Parcel join: each placed account is then linked to the county parcel it sits
 * on, by house number and street against the parcel's situs address near the
 * pin (rules "address", "number", "nearest"; see linkParcel). With --apply the
 * parcel number goes on the account and the parcel's land use, acreage, values
 * and last sale date go to public/data/parcels.json, keyed by parcel number.
 *
 * Never writes a name: the export's name columns and the parcel file's owner
 * column are not read into anything this script writes.
 *
 * Reports: tools/reports/build-locations.md (summary) and .csv (one row per account).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  TIER, TIER_NAMES, buildIndex, buildPolygonIndex, matchAddress, parcelStreetZip, readChunked, readOptionalJson,
} from "./vendor/address-match/addressMatch.mjs";
import SETTINGS from "./water-settings.mjs";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, "..");            // react-app
const ROOT = resolve(APP, "..");            // the repo
const FLEET = resolve(ROOT, "..");          // C:\projects
const OUT = join(APP, "public", "data", "locations.json");
const REPORTS = join(ROOT, "tools", "reports");
const APPLY = process.argv.includes("--apply");

const HOME = SETTINGS.home;
/** Jurisdictions this water system is expected to serve; anything else is listed for a look. */
const EXPECTED = new Set(SETTINGS.expected);
/** Service area box (see water-settings.mjs). */
const BOX = SETTINGS.box;
const inBox = (lat, lon) => lat > BOX.lat0 && lat < BOX.lat1 && lon > BOX.lon0 && lon < BOX.lon1;
/** Geographies to try, in order; a row's own ZIP goes first. */
const GEOS = SETTINGS.geos;

const count = (arr, key) => { const m = new Map(); for (const x of arr) m.set(key(x), (m.get(key(x)) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
const metres = (aLat, aLon, bLat, bLon) => Math.hypot((aLat - bLat) * 111000, (aLon - bLon) * 84000);
const str = (v) => (v == null ? "" : String(v).trim());

// ------------------------------------------------------------ the export ---
const dataDir = join(ROOT, "Data");
const xlsxName = readdirSync(dataDir).filter((f) => SETTINGS.exportPattern.test(f)).sort().pop();
if (!xlsxName) { console.error(`No account export matching ${SETTINGS.exportPattern} in ${dataDir}`); process.exit(1); }
const book = XLSX.readFile(join(dataDir, xlsxName));
const sheet = book.Sheets[book.SheetNames[0]];
// Only the columns named in the settings are read. Name columns are never touched.
// (A settings function sees the whole row; it must not read a name column either.)
const C = SETTINGS.columns;
// A column is named by its header, or worked out from the row by a function (two columns joined, a constant).
const col = (r, name) => (typeof name === "function" ? str(name(r)) : name ? str(r[name]) : "");
const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" }).map((r) => ({
  AccountNumber: col(r, C.account),
  "SERVICE LOCATION": col(r, C.location),
  StreetNumber: col(r, C.number),
  StreetName: col(r, C.streetName),
  STATUS: col(r, C.status),
  City: col(r, C.city),
  State: col(r, C.state),
  ZipCode: col(r, C.zip),
}));
console.log(`${xlsxName}: ${rows.length.toLocaleString()} accounts`);
const seen = new Set();
for (const r of rows) {
  if (!r.AccountNumber) { console.error("A row has no AccountNumber; stopping."); process.exit(1); }
  if (seen.has(r.AccountNumber)) { console.error(`Account ${r.AccountNumber} appears twice; stopping.`); process.exit(1); }
  seen.add(r.AccountNumber);
}

/** "CHURCHILL-HUBBARD RD RD" -> "CHURCHILL-HUBBARD RD": the export doubles the type on some rows. */
const cleanStreetName = (s) => s.toUpperCase().replace(/\s+/g, " ").replace(/\b(RD|ST|AVE|DR|LN|CT|BLVD)\s+\1$/, "$1").trim();
/** Street names the export spells differently from the county's address points (see water-settings.mjs). */
const STREET_ALIASES = SETTINGS.streetAliases;
/** "128.5" -> "128": a half number is the same building as far as the map goes. */
const houseNumber = (s) => (s.match(/^\d+/) ?? [""])[0];

// --------------------------------------------------------------- sources ---
const sibling = (repo, file) => join(FLEET, repo, "react-app", "public", "data", file);
const apPath = sibling("TrumbullCountyAddressPoints", "address-points.json");
const pcPath = sibling("TrumbullCountyParcels", "parcels.json");
const allPoints = readOptionalJson(apPath);
const allParcels = existsSync(pcPath) ? readChunked(pcPath) : null;
if (!allPoints && !allParcels) { console.error("Neither TrumbullCountyAddressPoints nor TrumbullCountyParcels is beside this repo."); process.exit(1); }
const addressPoints = (allPoints ?? []).filter((p) => inBox(p.y, p.x));
// Parcels: position, number, situs and jurisdiction only. Owner names are dropped here.
const areaParcels = (allParcels ?? []).filter((p) => p.y && p.x && inBox(p.y, p.x));
const parcels = areaParcels.map((p) => ({ n: p.n, f: p.f, z: p.z, x: p.x, y: p.y, j: p.j }));
// What the app may show about a parcel. The owner column (o) and the legal description (d) are left behind.
const parcelFacts = new Map();
for (const p of areaParcels) {
  if (!p.n || parcelFacts.has(p.n)) continue;
  parcelFacts.set(p.n, { u: p.u ?? "", a: p.a ?? null, lm: p.lm ?? null, bm: p.bm ?? null, tm: p.tm ?? null, ta: p.ta ?? null, s: p.s ?? "", j: p.j ?? "", f: String(p.f ?? "").replace(/\s+/g, " ").trim() });
}
console.log(`  address points in the service area: ${addressPoints.length.toLocaleString()} of ${(allPoints ?? []).length.toLocaleString()}`);
console.log(`  parcels in the service area:        ${parcels.length.toLocaleString()} of ${(allParcels ?? []).length.toLocaleString()}`);

const boundaries = { type: "FeatureCollection", features: [] };
for (const county of ["trumbull", "mahoning"]) {
  const fc = readOptionalJson(join(FLEET, "OhioJurisdictions", "react-app", "public", "data", "counties", `${county}.json`));
  if (fc) boundaries.features.push(...fc.features);
}
// A city or village wins over the township it sits inside.
boundaries.features.sort((a, b) => (a.properties.type === "Township" ? 1 : 0) - (b.properties.type === "Township" ? 1 : 0));
const jurisdictions = buildPolygonIndex(boundaries, (f) => f.properties.name);
console.log(`  jurisdiction boundaries: ${boundaries.features.length}`);
if (!jurisdictions.size) { console.error("No OhioJurisdictions boundaries found; stopping."); process.exit(1); }

const ix = buildIndex({ addressPoints, parcels, cities: GEOS.map((g) => g.city) });
// Postal city and ZIP of the address point nearest a pin (the post office's, not the export's blanket "Girard 44420").
const nearestPoint = (lat, lon) => {
  let best = null, bestD = 40; // metres
  for (const p of addressPoints) {
    if (Math.abs(p.y - lat) > 0.0005 || Math.abs(p.x - lon) > 0.0007) continue;
    const d = metres(lat, lon, p.y, p.x);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
};

// ------------------------------------------------------------ hand fixes ---
const fixesPath = join(ROOT, "tools", "address-fixes.csv");
const fixes = new Map();
if (existsSync(fixesPath)) {
  const lines = readFileSync(fixesPath, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const head = lines.shift().split(",").map((h) => h.trim().toLowerCase());
  for (const line of lines) {
    const cells = line.split(",").map((c) => c.trim());
    const get = (k) => cells[head.indexOf(k)] ?? "";
    if (get("account")) fixes.set(get("account"), { address: get("address"), lat: Number(get("lat")), lon: Number(get("lon")), note: get("note") });
  }
  console.log(`  hand fixes: ${fixes.size}`);
}

// Hand-kept notes on the accounts sent to review: what the county data shows and the question to settle.
const reviewNotes = readOptionalJson(join(ROOT, "tools", "review-notes.json")) ?? {};

// ---------------------------------------------------------- current pins ---
const current = new Map();
for (const loc of readOptionalJson(OUT) ?? []) for (const a of loc.accounts) current.set(a.acct, { lat: loc.lat, lon: loc.lon, jurisdiction: loc.jurisdiction ?? "", parcel: a.parcel ?? "" });

// Old pins that held more than one house number: the first build's fallback points.
const oldNumbers = new Map();
for (const r of rows) {
  const o = current.get(r.AccountNumber);
  if (!o) continue;
  const k = `${o.lat},${o.lon}`;
  if (!oldNumbers.has(k)) oldNumbers.set(k, new Set());
  oldNumbers.get(k).add(houseNumber(r.StreetNumber));
}
const oldStacked = new Set([...oldNumbers].filter(([, set]) => set.size > 1).map(([k]) => k));
const LOOSE = new Set(["parcel", "prefix", "street"]);

// ----------------------------------------------------------------- match ---
const tierOrder = (t) => (t === TIER.NONE ? 99 : t);
const OWN_ZIP_TIERS = new Set([TIER.EXACT, TIER.QUADRANT, TIER.NO_TYPE].filter((t) => t !== undefined));
/** Tiers that found the account's own house number on the street. */
const HOUSE_TIERS = OWN_ZIP_TIERS;
/** Optional settings: fallback street names and sites (see water-settings.mjs). */
const STREET_FALLBACKS = SETTINGS.streetFallbacks ?? {};
const SITES = SETTINGS.sites ?? [];
function place(street, zip) {
  let best = null;
  // The row's own ZIP first, then the rest in their set order.
  const geos = [...GEOS.filter((g) => g.zip === zip), ...GEOS.filter((g) => g.zip !== zip)];
  for (const geo of geos) {
    const m = matchAddress(ix, { street, city: geo.city, zip: geo.zip });
    if (m.tier === TIER.NONE || !inBox(m.lat, m.lon)) continue;
    // Where the export carries a real city and ZIP per row, a house-number match in the row's
    // own ZIP stands, even if another town has the same number on a street spelled closer
    // ("314 Grant St" is 314 GRANT AVE in McDonald, not 314 GRANT ST in Niles).
    if (SETTINGS.trustRowZip && geo.zip === zip && OWN_ZIP_TIERS.has(m.tier)) return m;
    if (!best || tierOrder(m.tier) < tierOrder(best.tier)) best = m;
    if (best.tier === TIER.EXACT) break;
  }
  return best;
}

const out = [];
for (const r of rows) {
  const acct = r.AccountNumber;
  const streetName = cleanStreetName(r.StreetName);
  const number = houseNumber(r.StreetNumber);
  const old = current.get(acct) ?? null;
  const fix = fixes.get(acct);
  let method = "none", lat = null, lon = null, parcelId = "";

  // A "site" is one place the export lists by unit, not by street address (a mall's stores):
  // every account on it goes on the site's own pin, marked approximate.
  const site = fix ? null : SITES.find((s) => s.match.test(r["SERVICE LOCATION"]));
  if (fix && fix.lat && fix.lon) {
    method = "manual"; lat = fix.lat; lon = fix.lon;
  } else if (site) {
    method = "site"; lat = site.lat; lon = site.lon;
  } else {
    let m = place(fix?.address || `${number} ${STREET_ALIASES[streetName] ?? streetName}`, r.ZipCode);
    // A fallback name is tried only when the street as written gives no house-number match:
    // the export's name is a real street elsewhere, so it must not be replaced outright.
    const other = fix ? null : STREET_FALLBACKS[streetName];
    if (other && !(m && HOUSE_TIERS.has(m.tier))) {
      const m2 = place(`${number} ${other}`, r.ZipCode);
      if (m2 && HOUSE_TIERS.has(m2.tier)) m = m2;
    }
    if (m) { method = TIER_NAMES[m.tier]; lat = m.lat; lon = m.lon; parcelId = m.parcelId ?? ""; }
  }

  // Two guards send a match back for a person to look at instead of trusting it:
  //  - it lands in a jurisdiction this water system is not expected to serve
  //    (a same-named street in Niles or McDonald);
  //  - a loose match (parcel, prefix, nearest number) drags a pin that was not
  //    one of the old stacked points more than 300 m.
  // The reason is written for a reader of the app's "Accounts to review" report, not for a programmer.
  const HOW = { exact: "an exact address", quadrant: "an address", noType: "an address with a different street type", addressElsewhere: "an address", parcel: "a parcel address", prefix: "a similar street name", voter: "a voter address", street: "the nearest house number on the street" };
  let reason = "";
  if (method === "none") reason = "Not found in the county's address points or parcels.";
  else if (method !== "manual" && method !== "site") {
    const j = jurisdictions.locate(lat, lon) ?? "Outside mapped area";
    const far = old ? metres(lat, lon, old.lat, old.lon) : 0;
    if (!EXPECTED.has(j)) reason = `The only match (${HOW[method] ?? method}) is in ${j}, which ${HOME} water is not expected to serve.`;
    // An old pin that is itself outside the expected jurisdictions is no evidence against a move.
    else if (LOOSE.has(method) && far > 300 && old && EXPECTED.has(old.jurisdiction) && !oldStacked.has(`${old.lat},${old.lon}`)) reason = `The best match (${HOW[method] ?? method}) would move the pin ${Math.round(far).toLocaleString()} m, which is too far to accept on that evidence.`;
  }

  let status;
  if (reason) {
    status = "review";
    method = method === "none" ? "none" : `${method} (not used)`;
    lat = old?.lat ?? null; lon = old?.lon ?? null; parcelId = "";
  } else status = method === "street" || method === "site" ? "approximate" : "placed";

  const jurisdiction = lat == null ? "" : jurisdictions.locate(lat, lon) ?? "Outside mapped area";
  const post = lat == null || status === "review" ? null : nearestPoint(lat, lon);
  const title = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\bMc ([a-z])/i, (_, c) => `Mc${c.toUpperCase()}`);
  out.push({
    acct,
    // The export's SERVICE LOCATION already carries any apartment ("1006 POWERS AVE, Apt: 3").
    street: r["SERVICE LOCATION"].replace(/\s+/g, " ").replace(/\b(RD|ST|AVE|DR|LN|CT|BLVD) \1\b/, "$1"),
    city: post?.c ? title(post.c) : r.City,
    state: r.State || "OH",
    zip: post?.z ? String(post.z) : r.ZipCode,
    status: r.STATUS || SETTINGS.defaultStatus,
    parcel: parcelId || old?.parcel || "",
    streetName,
    lat, lon, method, placeStatus: status, reason, jurisdiction,
    // The county address point under an approximate pin, for the note the app shows.
    nearAddress: status === "approximate" ? post?.a ?? "" : "",
    siteNote: site?.note ?? "",
    siteName: site?.name ?? "",
    oldLat: old?.lat ?? null, oldLon: old?.lon ?? null, oldJurisdiction: old?.jurisdiction ?? "",
    moved: old && lat != null ? Math.round(metres(lat, lon, old.lat, old.lon)) : null,
  });
}

// ----------------------------------------------------------- parcel join ---
// Parcels on a grid of 0.001-degree cells (about 110 m by 85 m), each with the
// house numbers and street cores its situs address stands for.
// The county's parcel file writes a situs its own way: no street type and usually no
// direction ("543 KLINE" for 543 E KLINE ST), two house numbers for a double
// ("908 910 HIGHLAND", "1031 33 PATRICIA DR", "557-559 PARK"), and a few names spelled
// differently ("PITTSBURG", "BROWNS"). The shared library's coreName() also drops a lone
// word that can be a street type ("PARK", "HIGHLAND"), which is right for whole addresses
// but leaves nothing to compare here. So this join reads both sides with its own small
// parser: house numbers first, then the street name with directions and type removed.
const DIRS = new Set(["N", "S", "E", "W", "NE", "NW", "SE", "SW", "NORTH", "SOUTH", "EAST", "WEST"]);
const TYPES = new Set(["ST", "STREET", "AVE", "AVENUE", "DR", "DRIVE", "RD", "ROAD", "LN", "LANE", "CT", "COURT", "PL", "PLACE", "BLVD", "CIR", "CIRCLE", "TRL", "TRAIL", "TRCE", "TRACE", "WAY", "TER", "EXT"]);
/** "E KLINE ST" -> "KLINE"; "PARK AVE" -> "PARK"; "N ST CLAIR AVE" -> "STCLAIR". */
const ORDINALS = { "1ST": "FIRST", "2ND": "SECOND", "3RD": "THIRD", "4TH": "FOURTH", "5TH": "FIFTH", "6TH": "SIXTH", "7TH": "SEVENTH", "8TH": "EIGHTH", "9TH": "NINTH", "10TH": "TENTH", "11TH": "ELEVENTH", "12TH": "TWELFTH" };
function streetKey(words) {
  // "5TH" and "FIFTH" are the same street: the county's parcel file spells numbered streets out.
  const w = words.map((x) => ORDINALS[x] ?? x).filter((x) => x && !/^\d/.test(x));
  // Type and trailing direction first, so "NORTH AVE" and "EAST DR" keep their names.
  let trimmed = true;
  while (trimmed && w.length > 1) {
    trimmed = false;
    if (DIRS.has(w.at(-1)) || TYPES.has(w.at(-1))) { w.pop(); trimmed = true; }
  }
  while (w.length > 1 && DIRS.has(w[0])) w.shift();
  return w.join("");
}
const wordsOf = (street) => String(street).toUpperCase().replace(/'/g, "").replace(/[().,-]/g, " ").split(/\s+/).filter(Boolean);
/** A parcel situs -> the house numbers it stands for and its street key. */
function readSitus(situs) {
  const tokens = wordsOf(String(situs).replace(/(\d)\s*-\s*(\d)/g, "$1 $2").replace(/-/g, " "));
  const numbers = [];
  let i = 0;
  for (; i < tokens.length && /^\d+$/.test(tokens[i]); i++) {
    let n = Number(tokens[i]);
    const first = numbers[0];
    if (first != null) {
      // "1031 33" means 1031 and 1033.
      if (n < first && tokens[i].length < String(first).length) n = Number(String(first).slice(0, -tokens[i].length) + tokens[i]);
      if (n > first && n - first <= 12) { for (let k = first + ((n - first) % 2 === 0 ? 2 : 1); k < n; k += (n - first) % 2 === 0 ? 2 : 1) numbers.push(k); }
      else if (n <= first) continue;
    }
    numbers.push(n);
  }
  return { numbers: numbers.filter((n) => n > 0).map(String), key: streetKey(tokens.slice(i)) };
}
const cell = (lat, lon) => `${Math.round(lat * 1000)},${Math.round(lon * 1000)}`;
const pgrid = new Map();
for (const p of parcels) {
  const [street] = parcelStreetZip(p.f, new Set(GEOS.map((g) => g.city)), 2);
  p.situs = readSitus(street);
  const k = cell(p.y, p.x);
  if (!pgrid.has(k)) pgrid.set(k, []);
  pgrid.get(k).push(p);
}
const sameStreet = (a, b) => {
  if (!a || !b) return false;
  const x = a, y = b;
  return x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x)));
};
/**
 * The parcel an account sits on. Rules, strictest first:
 *   address  a parcel within 120 m whose situs has this house number and street
 *   number   a parcel within 60 m with this house number on another street (a corner lot)
 *   nearest  a parcel on the same street whose own number differs: within 30 m when the
 *            parcel is not a single-family or vacant lot (apartments, a plaza, a
 *            complex under one number), or within 6 m for any parcel (a double the
 *            county records under one of its two numbers). A neighbour's house is
 *            deliberately not accepted: reading a sample showed plain "nearest
 *            parcel" often picked the lot next door.
 * Approximate pins are not linked: the pin is not on the account's own address.
 */
function linkParcel(a, wanted) {
  if (a.placeStatus !== "placed") return { rule: "none", why: "approximate pin" };
  let byAddress = null, byNumber = null, nearest = null;
  const cy = Math.round(a.lat * 1000), cx = Math.round(a.lon * 1000);
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    for (const p of pgrid.get(`${cy + dy},${cx + dx}`) ?? []) {
      const d = metres(a.lat, a.lon, p.y, p.x);
      if (wanted.keys.some((k) => sameStreet(p.situs.key, k)) && (!nearest || d < nearest.d)) nearest = { p, d };
      if (!p.situs.numbers.includes(wanted.number)) continue;
      if (wanted.keys.some((k) => sameStreet(p.situs.key, k))) { if (!byAddress || d < byAddress.d) byAddress = { p, d }; }
      else if (!byNumber || d < byNumber.d) byNumber = { p, d };
    }
  }
  if (byAddress && byAddress.d <= 120) return { rule: "address", ...byAddress };
  if (byNumber && byNumber.d <= 60) return { rule: "number", ...byNumber };
  if (nearest) {
    const use = String(parcelFacts.get(nearest.p.n)?.u ?? "");
    const oneHouseOrVacant = /^(500|501|510|511)$/.test(use);
    if (nearest.d <= 6 || (nearest.d <= 30 && !oneHouseOrVacant)) return { rule: "nearest", ...nearest };
  }
  return { rule: "none", why: "no parcel with this address near the pin" };
}
for (const a of out) {
  // Try the street as the city wrote it and as the county's address points spell it; the parcel file uses either.
  const wanted = {
    number: houseNumber(a.street),
    keys: [a.streetName, STREET_ALIASES[a.streetName], STREET_FALLBACKS[a.streetName]].filter(Boolean).map((n) => streetKey(wordsOf(n))),
  };
  const link = linkParcel(a, wanted);
  a.parcelRule = link.rule;
  a.parcelWhy = link.why ?? "";
  a.parcel = link.p?.n ?? "";
  a.parcelSitus = link.p ? String(link.p.f ?? "").replace(/\s+/g, " ").trim() : "";
  a.parcelMetres = link.p ? Math.round(link.d) : null;
  // For an approximate pin, say in plain words what the county's data lacks and where the pin was put.
  a.approxNote = "";
  if (a.siteNote) a.approxNote = a.siteNote;
  else if (a.placeStatus === "approximate") {
    const nice = (t) => t.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\bMc([a-z])/g, (_, c) => `Mc${c.toUpperCase()}`);
    const nearWords = wordsOf(a.nearAddress);
    const onSameStreet = a.nearAddress && wanted.keys.some((k) => sameStreet(streetKey(nearWords), k));
    // The county marks an address point it has no house number for with 0 or -9.
    const unnumbered = /^(-\d+|0)\s/.test(a.nearAddress);
    const lacks = `The county's address data has no ${a.street}.`;
    a.approxNote = !onSameStreet
      ? `${lacks} This pin is on the nearest known house number on that street.`
      : unnumbered
        ? `${lacks} This pin is on a county address point on ${nice(a.nearAddress.replace(/^\S+\s/, ""))} that has no house number.`
        : `${lacks} This pin is on the nearest known address, ${nice(a.nearAddress)}.`;
  }
}
const byParcelRule = count(out, (a) => a.parcelRule);
const linked = out.filter((a) => a.parcel);
const MAJOR = { 1: "Agricultural", 2: "Mineral", 3: "Industrial", 4: "Commercial", 5: "Residential", 6: "Exempt (public / charitable)", 7: "Exempt / other", 8: "Public utility", 9: "Other", 0: "Unclassified" };
const majorOf = (n) => MAJOR[Number(String(parcelFacts.get(n)?.u ?? "").match(/\d/)?.[0] ?? 0)];
const byLandUse = count(linked, (a) => majorOf(a.parcel));
const distinctParcels = new Set(linked.map((a) => a.parcel));
const jurDisagree = count(linked.filter((a) => parcelFacts.get(a.parcel)?.j && parcelFacts.get(a.parcel).j !== a.jurisdiction), (a) => `pin ${a.jurisdiction} / parcel ${parcelFacts.get(a.parcel).j}`);
const valueOf = (pred) => [...distinctParcels].filter(pred).reduce((t, n) => t + (parcelFacts.get(n)?.tm ?? 0), 0);
const parcelHome = new Map(linked.map((a) => [a.parcel, a.jurisdiction]));
// A fixed, repeatable sample of each rule for a person to read: every Nth link.
const sampleOf = (rule, n = 12) => { const rows = out.filter((a) => a.parcelRule === rule); const step = Math.max(1, Math.floor(rows.length / n)); return rows.filter((_, i) => i % step === 0).slice(0, n); };

// ------------------------------------------------------------- reconcile ---
if (out.length !== rows.length) { console.error("Row count changed between reading and matching; stopping."); process.exit(1); }
const byMethod = count(out, (a) => a.method);
const byStatus = count(out, (a) => a.placeStatus);
const sum = (pairs) => pairs.reduce((t, [, n]) => t + n, 0);
if (sum(byMethod) !== out.length || sum(byStatus) !== out.length) { console.error("The tallies do not add up to the account count; stopping."); process.exit(1); }

const moveBucket = (a) => (a.moved == null ? "no old pin" : a.placeStatus === "review" ? "kept (review)" : a.moved < 50 ? "under 50 m" : a.moved < 150 ? "50-150 m" : a.moved < 500 ? "150-500 m" : "over 500 m");
const byMove = count(out, moveBucket);
const jurNew = count(out, (a) => a.jurisdiction);
const jurOld = count(out, (a) => a.oldJurisdiction || "(none)");
if (sum(byParcelRule) !== out.length) { console.error("The parcel-link tallies do not add up to the account count; stopping."); process.exit(1); }
const jurChange = count(out.filter((a) => a.oldJurisdiction && a.oldJurisdiction !== a.jurisdiction), (a) => `${a.oldJurisdiction} -> ${a.jurisdiction}`);
const outsideNew = out.filter((a) => a.jurisdiction !== HOME).length;
const outsideOld = out.filter((a) => a.oldJurisdiction && a.oldJurisdiction !== HOME).length;
const unexpected = out.filter((a) => !EXPECTED.has(a.jurisdiction));

// Locations: accounts that share a pin.
const locMap = new Map();
for (const a of out) {
  if (a.lat == null) continue;
  const key = `${a.lat.toFixed(6)},${a.lon.toFixed(6)}`;
  if (!locMap.has(key)) locMap.set(key, []);
  locMap.get(key).push(a);
}
const stacked = [...locMap.values()].filter((list) => new Set(list.map((a) => houseNumber(a.street))).size > 1);
const streets = new Set(out.map((a) => a.streetName));

// --------------------------------------------------------------- reports ---
mkdirSync(REPORTS, { recursive: true });
const csvCell = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csvHead = ["account", "address", "placeStatus", "method", "reviewReason", "movedMetres", "oldJurisdiction", "newJurisdiction", "oldLat", "oldLon", "newLat", "newLon", "city", "zip", "parcel", "parcelRule", "parcelSitus", "parcelMetres", "landUse", "parcelJurisdiction"];
const csvRows = [...out].sort((a, b) => (b.moved ?? -1) - (a.moved ?? -1)).map((a) => [a.acct, a.street, a.placeStatus, a.method, a.reason, a.moved, a.oldJurisdiction, a.jurisdiction, a.oldLat, a.oldLon, a.lat, a.lon, a.city, a.zip, a.parcel, a.parcelRule, a.parcelSitus, a.parcelMetres, parcelFacts.get(a.parcel)?.u ?? "", parcelFacts.get(a.parcel)?.j ?? ""]);
writeFileSync(join(REPORTS, "build-locations.csv"), "\uFEFF" + [csvHead, ...csvRows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n");

const table = (pairs, h1, h2 = "Accounts") => [`| ${h1} | ${h2} |`, "|---|---:|", ...pairs.map(([k, n]) => `| ${k} | ${n.toLocaleString()} |`)].join("\n");
const md = `# build-locations report

${APPLY ? "Applied: locations.json was rewritten." : "Report only: nothing in the app was changed."} Source: \`Data/${xlsxName}\`.

Accounts read: **${rows.length.toLocaleString()}**. Accounts in this report: **${out.length.toLocaleString()}**. Every table below adds up to that number.

## How each account was placed

${table(byStatus, "Result")}

${table(byMethod, "Match method")}

## How far each pin would move

${table(byMove, "Distance from the current pin")}

## Jurisdiction, before and after

${table(jurOld, "Current jurisdiction")}

${table(jurNew, "New jurisdiction")}

Accounts outside ${HOME} city limits: **${outsideOld.toLocaleString()}** now, **${outsideNew.toLocaleString()}** after.

${jurChange.length ? table(jurChange, "Change") : "No account changes jurisdiction."}

## Shape of the result

- Locations (distinct pins): ${locMap.size.toLocaleString()}
- Pins holding more than one house number: ${stacked.length.toLocaleString()} (${stacked.reduce((t, l) => t + l.length, 0).toLocaleString()} accounts)
- Distinct street names for the Street filter: ${streets.size.toLocaleString()}
- Accounts in a jurisdiction this system is not expected to serve: ${unexpected.length.toLocaleString()}

## Parcel join

Each placed account linked to the county parcel it sits on (${linked.length.toLocaleString()} of ${out.length.toLocaleString()} accounts, on ${distinctParcels.size.toLocaleString()} distinct parcels).

${table(byParcelRule, "Link rule")}

- **address**: a parcel within 120 m whose own address has this house number and street.
- **number**: a parcel within 60 m with this house number on another street (a corner lot).
- **nearest**: a parcel on the same street under a different number: an apartment block, plaza or complex within 30 m, or any parcel within 6 m (a double recorded under one number). A neighbouring single house is not accepted.
- **none**: an approximate pin, or no parcel with this address near the pin.

### Linked accounts by land use

${table(byLandUse, "Parcel class")}

Total market value of the linked parcels: **$${Math.round(valueOf(() => true)).toLocaleString()}**, of which **$${Math.round(valueOf((n) => parcelHome.get(n) !== HOME)).toLocaleString()}** is outside ${HOME}.

### Where the pin and the parcel disagree on jurisdiction

${jurDisagree.length ? table(jurDisagree, "Pin / parcel") : "None."}

### A sample of each rule to read

${["address", "number", "nearest"].map((rule) => `**${rule}**\n\n| Account address | Parcel address | Parcel | Metres |\n|---|---|---|---:|\n${sampleOf(rule).map((a) => `| ${a.street} | ${a.parcelSitus} | ${a.parcel} | ${a.parcelMetres} |`).join("\n")}`).join("\n\n")}

## Accounts for a person to look at (${out.filter((a) => a.placeStatus === "review").length})

These keep their current pin and are marked approximate. To settle one, add a row to
\`tools/address-fixes.csv\` (columns \`account,address,lat,lon,note\`) and run the script again.

| Account | Address | Current jurisdiction | Issue | What the county data shows |
|---|---|---|---|---|
${out.filter((a) => a.placeStatus === "review").map((a) => `| ${a.acct} | ${a.street} | ${a.jurisdiction} | ${a.reason} | ${reviewNotes[a.acct] ?? ""} |`).join("\n")}

The full list, one row per account and largest move first, is \`build-locations.csv\` beside this file.
`;
writeFileSync(join(REPORTS, "build-locations.md"), md);

console.log("\nResult:      ", byStatus.map(([k, n]) => `${k} ${n}`).join(", "));
console.log("Method:      ", byMethod.map(([k, n]) => `${k} ${n}`).join(", "));
console.log("Move:        ", byMove.map(([k, n]) => `${k} ${n}`).join(", "));
console.log("Jurisdiction:", jurNew.map(([k, n]) => `${k} ${n}`).join(", "));
console.log(`Outside ${HOME}: ${outsideOld} now -> ${outsideNew} after`);
console.log(`Locations ${locMap.size}, stacked pins ${stacked.length}, streets ${streets.size}`);
console.log("Parcel link: ", byParcelRule.map(([k, n]) => `${k} ${n}`).join(", "), `(${distinctParcels.size} parcels)`);
console.log("Land use:    ", byLandUse.map(([k, n]) => `${k} ${n}`).join(", "));
console.log(`Reports: ${join(REPORTS, "build-locations.md")} and .csv`);

// ----------------------------------------------------------------- apply ---
if (!APPLY) { console.log("\nReport only. Nothing in react-app/public was changed. Re-run with --apply to write locations.json."); process.exit(0); }

// The street an account is filed under in the app's Street filter. The export puts a unit
// in front of the street on some rows ("A GREAT EAST PLAZA", "F12 EASTWOOD MALL"); those are
// filed under the street itself, and a site's accounts under the site's name. A lettered
// street ("A ST") and a direction ("E PARK AVE") are left alone. Matching is not affected:
// this is only the label the app shows.
const UNIT_LEAD = /^(?:[A-DF-MO-RT-VX-Z]|[A-Z]\d{1,2})\s+(?=\S)/;
const filedUnder = (a) => {
  if (a.siteName) return a.siteName.toUpperCase();
  const rest = a.streetName.replace(UNIT_LEAD, "");
  return rest !== a.streetName && !(rest.split(" ").length === 1 && TYPES.has(rest)) ? rest : a.streetName;
};
const locations = [...locMap.values()].map((list) => {
  const names = count(list, (a) => filedUnder(a)).map(([k]) => k);
  const loc = {
    lat: list[0].lat,
    lon: list[0].lon,
    // approx: true marks an account whose pin is the nearest known number on its street, or an unconfirmed old pin.
    accounts: list.map((a) => ({ acct: a.acct, street: a.street, city: a.city, state: a.state, zip: a.zip, lat: a.lat, lon: a.lon, parcel: a.parcel, ...(a.parcel ? { parcelLink: a.parcelRule } : {}), status: a.status, streetName: filedUnder(a), ...(a.placeStatus !== "placed" ? { approx: true } : {}), ...(a.approxNote ? { approxNote: a.approxNote } : {}),
      // Review accounts carry their issue and the note for the app's "Accounts to review" report.
      ...(a.placeStatus === "review" ? { review: a.reason, ...(reviewNotes[a.acct] ? { reviewNote: reviewNotes[a.acct] } : {}) } : {}) })),
    jurisdiction: list[0].jurisdiction,
    streetName: names[0],
    streetNames: names,
  };
  if (list.some((a) => a.placeStatus !== "placed")) loc.approx = true;
  return loc;
});
const written = locations.reduce((t, l) => t + l.accounts.length, 0);
// Accounts with no pin at all (nothing matched and the first build never placed them) cannot go on
// the map. They are written to unplaced.json so the app can list them in its "Not on the map" report.
const unplaced = out.filter((a) => a.lat == null).map((a) => ({ acct: a.acct, street: a.street, city: a.city, state: a.state, zip: a.zip, reason: a.reason || "Not found in the county's address points or parcels." }));
if (written + unplaced.length !== rows.length) { console.error(`Would write ${written} mapped and ${unplaced.length} unplaced accounts but read ${rows.length}; nothing written.`); process.exit(1); }
if (/"(display|LastName|FirstName|name)"/i.test(JSON.stringify(locations[0]))) { console.error("A name field reached the output; nothing written."); process.exit(1); }
writeFileSync(OUT, JSON.stringify(locations));
writeFileSync(join(APP, "public", "data", "unplaced.json"), JSON.stringify(unplaced));
// The linked parcels' facts, once each, keyed by parcel number. No owner names.
const parcelsOut = Object.fromEntries([...distinctParcels].sort().map((n) => [n, parcelFacts.get(n)]));
if (/"o"\s*:/.test(JSON.stringify(Object.values(parcelsOut)[0] ?? {}))) { console.error("An owner field reached parcels.json; not written."); process.exit(1); }
writeFileSync(join(APP, "public", "data", "parcels.json"), JSON.stringify(parcelsOut));
console.log(`\nWrote ${OUT}: ${locations.length.toLocaleString()} locations, ${written.toLocaleString()} accounts.`);
console.log(`Wrote unplaced.json: ${unplaced.length.toLocaleString()} accounts with no pin (listed in the app's "Not on the map" report).`);
