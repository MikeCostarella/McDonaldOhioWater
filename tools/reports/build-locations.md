# build-locations report

Applied: locations.json was rewritten. Source: `Data/McDonald Ohio - Water Accounts - 003.xlsx`.

Accounts read: **1,780**. Accounts in this report: **1,780**. Every table below adds up to that number.

## How each account was placed

| Result | Accounts |
|---|---:|
| placed | 1,754 |
| approximate | 14 |
| review | 12 |

| Match method | Accounts |
|---|---:|
| exact | 1,578 |
| noType | 140 |
| parcel | 27 |
| street | 14 |
| prefix | 6 |
| parcel (not used) | 5 |
| none | 4 |
| quadrant | 3 |
| exact (not used) | 1 |
| prefix (not used) | 1 |
| street (not used) | 1 |

## How far each pin would move

| Distance from the current pin | Accounts |
|---|---:|
| under 50 m | 1,768 |
| kept (review) | 12 |

## Jurisdiction, before and after

| Current jurisdiction | Accounts |
|---|---:|
| McDonald | 1,332 |
| Weathersfield Township | 447 |
| Warren | 1 |

| New jurisdiction | Accounts |
|---|---:|
| McDonald | 1,332 |
| Weathersfield Township | 447 |
| Warren | 1 |

Accounts outside McDonald city limits: **448** now, **448** after.

No account changes jurisdiction.

## Shape of the result

- Locations (distinct pins): 1,766
- Pins holding more than one house number: 12 (25 accounts)
- Distinct street names for the Street filter: 75
- Accounts in a jurisdiction this system is not expected to serve: 1

## Parcel join

Each placed account linked to the county parcel it sits on (1,693 of 1,780 accounts, on 1,678 distinct parcels).

| Link rule | Accounts |
|---|---:|
| address | 1,662 |
| none | 87 |
| number | 16 |
| nearest | 15 |

- **address**: a parcel within 120 m whose own address has this house number and street.
- **number**: a parcel within 60 m with this house number on another street (a corner lot).
- **nearest**: a parcel on the same street under a different number: an apartment block, plaza or complex within 30 m, or any parcel within 6 m (a double recorded under one number). A neighbouring single house is not accepted.
- **none**: an approximate pin, or no parcel with this address near the pin.

### Linked accounts by land use

| Parcel class | Accounts |
|---|---:|
| Residential | 1,633 |
| Commercial | 44 |
| Agricultural | 8 |
| Exempt (public / charitable) | 7 |
| Industrial | 1 |

Total market value of the linked parcels: **$230,699,000**, of which **$52,180,400** is outside McDonald.

### Where the pin and the parcel disagree on jurisdiction

None.

### A sample of each rule to read

**address**

| Account address | Parcel address | Parcel | Metres |
|---|---|---|---:|
| 2220 W 5th St | 2220 FIFTH | 23-039550 | 8 |
| 495 Dakota Ave | 495 DAKOTA | 26-170332 | 0 |
| 932 Florida Ave | 932 FLORIDA | 26-034962 | 0 |
| 305 Illinois Ave | 305 ILLINOIS | 26-003900 | 0 |
| 347 Indiana Ave | 347 INDIANA | 26-079800 | 0 |
| 920 Iowa Ave | 920 IOWA | 26-095960 | 0 |
| 345 Nebraska Ave | 345 NEBRASKA | 26-121311 | 0 |
| 713 Ohio Ave | 713 OHIO | 26-073400 | 0 |
| 702 Oregon Ave | 702 OREGON | 26-093890 | 0 |
| 321 Pennsylvania Ave | 321 PENNSYLVANIA | 26-126500 | 0 |
| 306 W 6th St | 306 SIXTH | 26-139200 | 0 |
| 504 W. Marshall Rd | 504 MARSHALL | 26-027151 | 0 |

**number**

| Account address | Parcel address | Parcel | Metres |
|---|---|---|---:|
| 2926 Denniston Ave | 2926 DENNISON | 23-039100 | 11 |
| 417 E 4th St | 415 417 GARFIELD | 26-070710 | 18 |
| 305 Iowa Ave | 305 W THIRD | 26-079825 | 27 |
| 3020 Mayfield Ave | 3020 NILES | 23-005934 | 20 |
| 969 McDonald Ave | 969 OWSLEY | 26-064800 | 15 |
| 1314 New Jersey Ave | 1314 MADISON | 26-044800 | 14 |
| 1895 Ohltown McDonald Rd | 1895 MCDONALD OHLTOWN RD | 21-901864 | 0 |
| 1010 Owsley North Rd | 1010 MARSHALL RD | 21-901866 | 18 |
| 1160 Parkview Ave | 1160 GIRARD AVE | 22-081580 | 41 |
| 1200 Pennsylvania Ave | 1200 ADAMS | 26-140669 | 15 |
| 404 W 6th St | 404 IOWA | 26-079326 | 24 |
| 2321 6th St | 2321 PITTSBURGH | 23-012500 | 25 |

**nearest**

| Account address | Parcel address | Parcel | Metres |
|---|---|---|---:|
| 2265 W 5th St | 0 FIFTH | 23-107100 | 5 |
| 303 Hayes Ave | 301 HAYES AVE | 26-052170 | 4 |
| 307 Hayes Ave | 301 HAYES AVE | 26-052170 | 9 |
| 331 Hayes Ave | 325 HAYES | 26-015470 | 9 |
| 306 Illinois Ave | 302 ILLINOIS | 26-044655 | 5 |
| 602 Illinois Ave | 0 ILLINOIS | 26-006505 | 18 |
| 400 Iowa Ave | 350 IOWA | 26-090700 | 11 |
| 252 Ohio Ave | 0 OHIO | 26-190055 | 18 |
| 406 Ohio Ave | 403 OHIO | 26-190850 | 12 |
| 408 Ohio Ave | 0 OHIO | 26-023783 | 28 |
| 413 Ohio Ave | 411 OHIO | 26-190849 | 11 |
| 2867 Pittsburgh Ave | 2857 PITTSBURGH | 23-044190 | 3 |

## Accounts for a person to look at (12)

These keep their current pin and are marked approximate. To settle one, add a row to
`tools/address-fixes.csv` (columns `account,address,lat,lon,note`) and run the script again.

| Account | Address | Current jurisdiction | Issue | What the county data shows |
|---|---|---|---|---|
| 762(14) | 618 Iowa Ave | McDonald | The only match (an exact address) is in Niles, which McDonald water is not expected to serve. |  |
| 1410 | 2128 Ohltown Girard Rd | Weathersfield Township | Not found in the county's address points or parcels. |  |
| 1611 | 1347 Ohltown Mcdonald Rd | Weathersfield Township | The best match (a parcel address) would move the pin 3,393 m, which is too far to accept on that evidence. |  |
| 1612 | 1348 Ohltown Mcdonald Rd | Weathersfield Township | The best match (a parcel address) would move the pin 3,377 m, which is too far to accept on that evidence. |  |
| 325(30) | 822 Parkside Pl | McDonald | The only match (a similar street name) is in Niles, which McDonald water is not expected to serve. |  |
| 156(05) | 1 Pennsylvania Ave | McDonald | Not found in the county's address points or parcels. |  |
| 157(05) | 2 Pennsylvania Ave | McDonald | Not found in the county's address points or parcels. |  |
| 1506 | 3040 Pittsburgh Ave | Weathersfield Township | The best match (the nearest house number on the street) would move the pin 313 m, which is too far to accept on that evidence. |  |
| 1396 | 2100 Salt Springs Rd | Weathersfield Township | The best match (a parcel address) would move the pin 336 m, which is too far to accept on that evidence. |  |
| 1613 | 2339 Warren Ave | Weathersfield Township | The best match (a parcel address) would move the pin 473 m, which is too far to accept on that evidence. |  |
| 1464 | 2273 Watson Marshall Rd | Weathersfield Township | The best match (a parcel address) would move the pin 629 m, which is too far to accept on that evidence. |  |
| 1511 | 2373 Youngstown Ave | Warren | Not found in the county's address points or parcels. |  |

The full list, one row per account and largest move first, is `build-locations.csv` beside this file.
