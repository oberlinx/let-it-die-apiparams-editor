# LET IT DIE Resurrected Server

One self-contained page (`index.html`): open it in a browser, load `apiparams.json` and/or `locdat.json`
(buttons or drag and drop), edit, and download. Nothing is uploaded anywhere.

## What it does

Built to work like the [LET IT DIE Offline Editor](https://github.com/oberlinx/let-it-die-save-editor): same look,
header, six sections with number keys, tabs with a dot where you changed something, status bar, Changes drawer
with Undo, a check panel, review before download, search (Ctrl+K), recent files and download history, a tour,
keyboard shortcuts and guides.

| Section | Tabs |
|---|---|
| 1 Account | Account (server details, TDM ranks, team price, Kill Coins Safe and SPLithium Tank, Bloodnium, weapon mastery, Restroom), Constants, Base upgrades, Events & Dates, Waiting Room, Radio |
| 2 Items | Items (one row per item with its prices, type and slot tabs, rarity chips, bulk price changes), Shop (lineups by family, one row per offer with currency, price and sale price, sales and currency switches, services & extras), Weapons & Armor, Research, Decals, Mushrooms & Stews, Mystery Bags |
| 3 Fighters | Fighters, Quests, Jackals, TDM |
| 4 Run & Floors | Floors, Enemies, Whistles |
| 5 Text | Text, Subtitles (locdat) |
| 6 Tools | All tables, Find, Compare, Raw data |

- Each table tab lists its rows with the game's icon and English name (from locdat), filters, sorting, paging, a
  details panel with every field, and **Bulk edit** (set / add / multiply a column on every row the filter shows,
  plus one-click presets such as "No waiting" for research).
- **File check** flags what your edits could break: changed types, duplicate ids, ids or text keys that don't exist,
  numbers turned negative, texts that got longer.
- **Compare** loads another apiparams/locdat (older version, backup, mod) and lists every difference, with "Use theirs".
- Values keep their type: a number stays a number, and a whole-number field refuses decimals.

## File format

On load the editor records how the file is written (4-space indent, CRLF line endings, `\/` and `\uXXXX` escaping
for the 4.18.0.1.0 files) and writes it back the same way. With no edits the download is byte-for-byte identical to
the file loaded; an edit changes only the lines of the values touched. Checked with the 4.18.0.1.0 sample files.

## Build

Source is in `src/` (same layout as the save editor; the icon sheets and theme come from it): `node build.js` stitches it into `index.html`;
`node build.js --check` fails if `index.html` is out of date.
