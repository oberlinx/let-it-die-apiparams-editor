# LET IT DIE apiparams & locdat Editor

One self-contained page (`index.html`): open it in a browser, load `apiparams.json` and/or `locdat.json`
(buttons or drag and drop), edit, and download. Nothing is uploaded anywhere.

## What it does

- **Overview**: file header (av, dv, env, ctime) and every apiparams table, grouped, with a short description (guesses).
- **Constants**: `const_ints`, `const_floats`, `const_strs` in one filterable list.
- **Tables**: any apiparams table as an editable grid: filter, sort, 100 rows a page, "changed only".
  Ids and `SECTION.TXT_ID` text keys show their English name underneath (needs locdat loaded for text).
  Lists and groups inside a row, or a whole row, are edited as JSON (with a warning if fields are added or removed).
- **Text**: locdat `loc.scts` by section, or searched across all text.
- **Subtitles**: locdat `sbt.pkgs`: time and text id per line, with the words shown.
- **Find**: any value or field name in both files, click to jump.
- **Changes** (status bar, or press C): every edit with before/after and Undo. Ctrl+S downloads the changed files.

Values keep their type: a number stays a number, and a whole-number field refuses decimals (decimal columns allow them).

## File format

On load the editor records how the file is written (4-space indent, CRLF line endings, `\/` and `\uXXXX` escaping
for the 4.18.0.1.0 files) and writes it back the same way. With no edits the download is byte-for-byte identical to
the file loaded; an edit changes only the lines of the values touched. Checked with the 4.18.0.1.0 sample files.

## Build

Source is in `src/` (same layout as the save editor): `node build.js` stitches it into `index.html`;
`node build.js --check` fails if `index.html` is out of date.
