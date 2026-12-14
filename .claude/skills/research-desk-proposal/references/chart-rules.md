# Chart and table rules (from the ES Toolkit)

Adapted from es-deck `references/review-points.md` (§3 Numbers and charts, §4 Tables) and `references/visual-patterns.md` (which chart for which message). Use these rules for every exhibit you build or redraw. `lib/exhibit-sanity.ts` checks the mechanical ones in code.

## Choose the chart from the message, not from the data

Order: the conclusion, then the exhibit that proves it, then let the exhibit's numbers set the headline's wording. The headline's words are the cue:

| Message | Chart | Cue words |
|---|---|---|
| Ranking / comparing items | `bar`, sorted largest first; highlight the item the headline names | largest, top, #1, more than |
| Trend over time | `line` (or `bar` for a few years); oldest on the left | grew, fell, since |
| Composition / share | `stacked_bar` (100% if shares); "Other" last | breakdown, share of, accounts for |
| Total and its breakdown over time | one `stacked_bar`, not two charts | |
| Several attributes of a few items | `table` | |

## Numbers and charts (review points §3)

- **Thousands separators.** Use them for 4 or more digits (12,500); years and codes are exceptions. The screen formats chart labels this way automatically.
- **Whole numbers.** Integers show no ".0".
- **Axes start at 0.** Bars and lines for quantities always start at 0, because starting part-way exaggerates differences. Charts on the screen always start at 0.
- **Label the important values.** At least label the base year and the latest year.
- **CAGR is one value with a period**, for example "2020–2025 CAGR 4.2%". Not a range.
- **Remove what doesn't serve the message.** Drop legends, series or ticks the message doesn't need. Use at most 4 series.
- **Emphasis matches the headline.** Highlight only what the headline names. If it says "3 players", highlight 3.
- **Every number is defined in the same place.** State the metric, unit (% vs percentage points, monthly vs daily), period and base (share of what; who was asked, n). Don't mix metrics or units in one chart. Values that differ by 1,000× usually mean mixed units.
- **Units carry a period, and terms are defined.** The unit label includes the year or period, and a term is defined at first use.
- **Same colour for the same kind of item.** If colours differ, say why.

## Tables (review points §4)

- **Number every row** (1, 2… or A, B…) so people can say "row 2". The screen numbers rows automatically.
- **Units go in the header, not the cells.** Write "Revenue (USD m)" in the header and just numbers in the cells. Every number in a column has the same unit.
- **Alignment.** Short values (✓/✗, counts, countries) are centered, text is left-aligned and numbers are right-aligned. The screen right-aligns numeric columns.
- **No zebra striping.** Colour only the rows that matter.
- **Break lines at meaning boundaries.** Avoid a last line of only one or two words.
- **No empty cells.** Leave a cell empty only in a frame that experts will fill; say so in the note.
- **Merge repeated categories.** When the same category repeats down a column, merge it.

## Sourcing (from the proposal standard)

- **Source and access date.** Every exhibit has a source (publisher, document, URL) and an access date. New figures always need both.
- **One basis per chart.** Don't mix bases (units vs value, different years) in one chart unless the note says so.
- **Missing data is visible.** Use null rather than 0, and the note says what experts will fill.
