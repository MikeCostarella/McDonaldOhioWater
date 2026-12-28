# McDonaldOhioWater: agent instructions

Read this before changing anything in this repo. It applies to every coding agent and every
machine (lvp-01, lvp-02).

## What this is

A map of the Village of McDonald, Ohio municipal water service accounts (1,780 accounts at 1,766
service locations), built to show where the village's water system serves, including the accounts
outside the village limits in Weathersfield Township. The data comes from a Village of McDonald
water account export.

- Live: https://mikecostarella.github.io/McDonaldOhioWater/
- Category (Statehouse manifest): municipal-topic
- One of four water apps on the same code: GirardOhioWater (the reference), HubbardOhioWater,
  McDonaldOhioWater, NilesOhioWater. A fix in one usually belongs in all four.

## Fleet standards

This app is held to `C:\projects\FleetStandards\STANDARDS.md`. Before handing work back, run:

```powershell
cd C:\projects\FleetStandards; python tools\fleet_check.py McDonaldOhioWater
cd C:\projects\McDonaldOhioWater\react-app; npx tsc --noEmit
cd C:\projects\McDonaldOhioWater\react-app; npm run build
```

All three run in **PowerShell**. A required check that fails is a blocker, not a note.

## How Mike works (do these by default)

- Every command gets its `cd` and says whether it runs in **PowerShell** or **cmd**. He uses
  Windows PowerShell 5, so chain commands with `;`, never `&&`.
- Put changes straight into `C:\projects\McDonaldOhioWater`. No zip deliveries.
- Hand back commit instructions **per repo**: which repo to select in Statehouse UI, the files changed
  and why, then a summary and a description, each in its own fenced code block.
- Say where and how to test a change: the tab or URL to open and what to look for.
- Leave Statehouse UI clean: 0 dirty, 0 flagged. Resolve stray changes and drop a Discard's stash.
- **Report before apply.** Data rebuilds and sweeps print what they would change and write only on
  an explicit go-ahead. A bare "now" or a pasted run of the report is not a go-ahead.

## Fleet rules learned the hard way

From `C:\projects\Statehouse\design\how-this-fleet-goes-wrong.md`:

- **Values copied from another repo** (place name, base path, og:url, map center) compile and deploy
  green while describing the wrong place. After copying from a sister water app, grep for its name.
- **Suspect the counter before believing the count.** Add the columns up and read a sample.
- Scripts are pure ASCII. Write files UTF-8 without a BOM.
- Use `git --no-optional-locks status` from the device bridge.
- **Port, do not improvise.** A UI feature the fleet already has (menu, tabs, legend, help) is copied
  from FleetStandards or a reference app such as OhioLearningInstitutions.

## This repo's specifics

- **`react-app/src/config/water.ts` is the only McDonald-specific source file** (title, home
  jurisdiction, "village", map centre). The rest of `src/` is shared with the other water apps: to
  bring a fix across, copy `src/` from the app that has it and keep this file. Also McDonald's own:
  `index.html`, `vite.config.ts`, `package.json`, `public/`, `tools/make-og-image.py`.
- **No customer names in the app.** `react-app/public/data/locations.json` is published on a public
  Pages site. It must never carry a name, phone number or balance. The account export in `Data/`
  and `PrototypeHTML/Index.html` have names; the `display` field that copied them into the JSON was
  removed on Dec 28 2026. Any script that rebuilds `locations.json` must not write names back.
- **`Data/` is private source material.** The repo must stay private while it holds the export.
- **The pins are rebuilt from county data** (Dec 28 2026) by `react-app/scripts/build-locations.mjs`:
  county address points and parcels, jurisdiction by point-in-polygon, each account linked to its
  county parcel (`public/data/parcels.json`, no owner names). It reports by default and writes only
  with `--apply`:
  `cd C:\projects\McDonaldOhioWater\react-app; node scripts/build-locations.mjs` (PowerShell).
  Do not hand-edit coordinates in `locations.json`; settle an account with a row in
  `tools/address-fixes.csv` (`account,address,lat,lon,note`) and re-run.
- **`react-app/scripts/water-settings.mjs` is the only McDonald-specific part of the rebuild**
  (service box, export columns, street aliases, `trustRowZip`). `build-locations.mjs` itself is
  shared with the other water apps.
- 14 accounts are approximate (the county has the street but not the house number) and carry an
  `approxNote` the details box shows; 12 are in review and keep their old pin (Reports tab).
  Account 117(05) "77 W 2nd St" is probably 77 E Second St (the county has that address and no
  77 W); it is left approximate until Mike confirms.
- `react-app/scripts/assign-jurisdictions.mjs` and `assign-streets.mjs` are the first build's scripts, kept for reference; the rebuild replaces them.
- `tools/make-og-image.py` redraws `react-app/public/og-image.png` from `locations.json`. Re-run it
  after the locations are rebuilt.
- `react-app/src/vendor/basemaps`, `react-app/src/vendor/help` and `react-app/src/vendor/address-lookup`
  are vendored from FleetShareableCodeComponents. Do not edit them here.
- Tabs live in the address: `#/view/map`, `#/view/list`, `#/view/summary` (and `#/view/reports`,
  `#/report/<id>` once rebuilt). See `src/routes.ts`.
- **Every view can be linked to** (FleetStandards "Report links"): the address carries the tab,
  the open account (`#/view/map/account/<number>`), the search (`?q=`), the Jurisdiction and Street
  filters (`?jur=` / `?nojur=`, `?streets=` / `?nostreets=`, names joined with `~`) and a report's
  sort. The reports and the Accounts List obey the same search and filters. Copy link (beside
  Clear, in the Reports tab and in an account's details) hands out the no-`#` form. A new filter
  or setting that changes what is listed must be added to `src/routes.ts` and to `FILTER_KEYS` in
  `src/lib/reportLinks.ts`, or copied links will drop it.
