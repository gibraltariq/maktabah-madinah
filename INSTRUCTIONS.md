# Digitizing job

Folders: `to-digitize/` holds scanned PDFs; `output/` holds one folder per book, named with the book's title, with one Markdown file per volume (`ج1.md`, `ج2.md`; a one-volume book is `<title>.md` in its folder); `done-digitizing/` holds PDFs that are finished.

All volumes of a book go in the same folder with the same `title` in the front matter. Reuse an existing book folder; do not create a second spelling of it. Take the volume number from the PDF name or title page. Footnote numbering starts at 1 in each volume.

## Weekly run cap (check first, every run)
This job runs in the cloud and cannot read the usage page, so runs are capped instead.
RUNS_PER_WEEK: 5
A week starts Monday 08:30 Asia/Calcutta. Count this week's lines in the run log of to-digitize/QUEUE.md that typed pages. At or above the cap: type nothing, say so in one line, stop.

## Where this lives
This repository is the library. Paths are relative to its root. Work on branch main: pull before starting. "Save" means commit and push. PDFs are already here, so read them directly; no staging from a computer is needed. Never force-push or rewrite history.

## Each run
1. Read `to-digitize/QUEUE.md`. Work on the first PDF in its table that is not finished. A PDF in `to-digitize/` that is not in the table is not started: add its name under "Not in the queue" and mention it in the report. If nothing in the table is left, say so and stop.
2. Do that book's "Pages per run" (default 100; if 5 or fewer would be left, do them too). One book per run. The book's custom rules in QUEUE.md, and those under "All books", override the defaults here. They never override the weekly run cap or the ban on deleting. The output file's `pages_done` is the true progress.
3. Render pages with `pdftoppm -gray -r 100 -png`, and type them by reading the page images. No OCR. Do not proofread-correct the author: keep the text as printed, including apparent misprints.
4. Save after every 10 pages: append, update `pages_done`, check, commit and push. A stopped run then resumes from `pages_done`. Never retype or rewrite earlier pages.

5. When a book's `pages_done` reaches `total_pages` and the check passes, move its PDF from `to-digitize/` to `done-digitizing/` (`mv -n`). The Markdown file stays in `output/`. Never move an unfinished book.

## Format (match the existing output file)
- Front matter: title, author, volume, genre, total_pages (PDF page count), pages_done: 1-N, proofread: false, source_pdf.
- `source_pdf:` the exact file name (no folder) of every PDF used to type this file, separated by ` | `.
- One `## [ص N]` heading per PDF page, in order, even for a blank page. N = PDF page number (check it equals the printed number; if not, record the printed number and note the difference in the front matter).
- A page's text goes under its own heading, even when a sentence runs across pages. Do not repeat the running header or page number.
- Chapter headings: `###` (sub-headings `####`). Blank line between paragraphs.
- The matn (printed bold inside parentheses) is written `(**...**)`.
- Footnotes: `[^n]` in the text, numbered continuously through the file (continue from the highest existing number); definitions `[^n]: ...` at the end of the same page section, one line each. A footnote that continues onto the next page stays whole with its first page.
- Anything unreadable: say so in [square brackets]; never guess silently.

## Genre
Every output file has a `genre:` line, copied from the book's "Genre" column in QUEUE.md. It is one name, spelled exactly as in `mcp-server/genres.json` (the Shamela categories). If a book has none, choose the closest from that list, write it in the queue row and the file, and say so in the report. All volumes of a book get the same genre.

## Check before each save
Page headings run 1..pages_done with no gap or repeat; every footnote reference has exactly one definition and the reverse.

## Update the queue
At the end of every run, including one that stops early or skips, update the book's row in QUEUE.md (pages done, status, date, genre if empty) and add one line to the top of the run log. Change nothing else there except the "Not in the queue" list.

## Report
End with: book, pages added, total done, and anything uncertain.
