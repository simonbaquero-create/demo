---
name: "research-desk-proposal"
description: "Draft a consultant's proposal to their client in 6 fixed sections (market background, client situation, key questions, hypotheses, approach, mock team & fees), each tagged by source, and list the gaps expert insights could close."
---

# Research Desk proposal

## Who this is for

Arches is an expert network. Research Desk is a tool for **consultants**: a consultant uses it to write a proposal to **their own client**. Arches helps by drafting that proposal from desk research and Arches data.

The draft is the consultant's document, written for the consultant's client. Write it in the voice of the consultant's firm ("we propose…"), never in Arches' voice, and never pitch Arches inside it.

The draft has gaps: things public sources can't answer, and hypotheses nobody has tested yet. The **next screen** (not this skill) proposes expert insights (AI interviews, B2B surveys or expert calls) to close those gaps before the consultant sends the proposal. So collect every gap carefully in the final `gaps` list. That list is the hand-off to the next screen.

This skill adapts the ES proposal standard (so-what lines, dense pages, consistent numbers, the client's language) and the **ES synthesis methods**.

**Read `references/synthesis-methods.md` before writing.** It sets how to:
- break down the issues;
- judge confidence and score the evidence;
- estimate market sizes by triangulation;
- write conclusions and the storyline.
The rules below point to it.

**Read `references/chart-rules.md` before building any exhibit.** It holds the ES Toolkit's chart and table rules: choose the chart from the message; axes from 0; units and periods; at most 4 series; units in table headers; numbered rows. Every exhibit is checked against them in code.

## Inputs

1. **Intake brief (first screen).** What the consultant said about their client's request: who the client is, their context, the decision, the scope. Don't ask these again. If something essential is missing, list it as a Gap.
2. **Research.** Web search results and public information gathered for this request, plus any Arches primary data that is available (EKB transcripts, past screening answers, archive).

There is no expert search in this skill. Who to interview is decided on the next screen.

## Source tags

Every section header carries one tag:

| Tag | Meaning |
|---|---|
| Public | Only public sources (web, reports, filings, statistics) |
| Arches | Arches primary data (EKB, archive, past screening answers) |
| Public + Arches | Both |
| Gap | Not enough evidence yet; say what is missing |
| Your team | Supplied by the consultant's own team; in this skill, mock data clearly marked SAMPLE |

Inside sections, label every figure, chart and table with its source and access date. Never mix an unsourced number into a sourced chart.

## The 6 sections (always in this order)

Each section is a heading, then a 1–2 line so-what message (a conclusion, not a topic label), then the supporting tables or charts.

### 1. Background & market (Public + Arches)

A consulting-style overview of the market, built from the web search and the public information already found.

- **One MECE cut.** Pick one cut that covers the whole market with no overlap (value chain stages, segments by end use, or regions that sum to the total). Use the same cut in every chart in the section.
- **Typical exhibits:**
  - market size and growth (bar or line)
  - segment or regional split (a stacked bar or table that sums to 100%)
  - key players table (player × segment × position)
  - drivers and constraints table
- **Units and sources.** Every chart states its unit, year and source.
- **Reconciling.** Totals must reconcile across exhibits. If sources disagree, show the range and say so rather than picking one silently.
- **Recency.** Only use figures whose source and recency were checked. Mark anything older than about 2 years, or likely changed by new regulation.
- **Estimates.** When no single official source gives the market size (or a share or revenue) the proposal needs, estimate it by triangulation (synthesis-methods §4). That means a definition first, then at least two approaches, conversions with sourced factors, and the 1.5× divergence rule. Hold the result as a range with a midpoint, mark whether the approaches are independent, and name the most sensitive input. Record each estimate in `estimates`, and show it as an exhibit that states what it was calculated from. If the most sensitive input is Low confidence, give only the range and add a gap.
- **Exhibit suggestions.** Beyond the exhibits you built, suggest 3–5 more in `exhibit_suggestions`. The consultant picks the ones that make the most convincing pitch for their client. Pick charts, tables or graphs that would persuade this client of this decision: for example a segment ranking, a player × segment map, cost-versus-payback, or an adoption trend. Give each one:
  - a so-what title;
  - a chart type;
  - what it argues;
  - the figures it would use;
  - a data status: **ready** (the figures were found), **partial** (some figures, or only a range) or **needs_experts** (a structure only, which experts would fill). Say what's missing.
  Include suggestions that depend on gaps. They show the client what the project will deliver, and they make the case for closing the gaps.
- **To confirm with experts.** Put recent developments that public sources can't yet explain into a short "To confirm with experts" box.

### 2. Client situation (Public + Arches)

Fill this from the intake brief, plus public information on the client's company where relevant.

- **Rows:**
  - who the client is
  - what decision is at stake, and by when
  - scope (geography, segment, time frame)
  - constraints (budget, deadline, sensitivities)
- **Wording.** Use the terms from the intake. Keep the client anonymous if the intake says so.
- **Missing items** are listed as Gap, never invented.

### 3. Key questions (Public + Arches)

The questions the consultant's project will answer for the client.

- **Issue tree.** 2–4 key questions, each split into sub-questions, numbered Q1, Q1.1 and so on. MECE at each level. Use the two tests in synthesis-methods §1: answering all the children answers the parent, and the children don't overlap.
- **Issue type.** Give each sub-question one type: numbers, regulation or judgement.
- **What would answer it.** For each sub-question, write the deciding criterion, starting with the source to use first (for example "Interview: …" or "Desk: …").
- **Precision.** Each sub-question names who and what precisely. No vague, undefined terms.
- **Main source.** For each sub-question, mark the main source: desk, expert interview, or both.

### 4. Initial hypotheses (Arches)

One hypothesis per key question, or per important sub-question.

- **Table columns:** Q number / hypothesis / supporting evidence so far (with source) / evidence score 0–5 / confidence (High, Med or Low) / what we can't say yet / what an expert must validate.
- **Evidence score.** Score from the table in synthesis-methods §2, using the question's issue type:
  - count only the strongest item of each evidence kind;
  - count non-independent sources once;
  - cap the score at 2 while sources conflict.
- **Confidence follows the score:** 4–5 is High, 3 is Med, 1–2 is Low. If you set it differently, explain why under "what we can't say yet".
- **What we can't say yet** is never empty.
- **Low and Med confidence.** Every hypothesis with Low or Med confidence is a gap. Name exactly which fact would raise the confidence.

### 5. Approach & workplan (Gap until confirmed)

How the consultant's team will run the project for the client.

- **Approach.** How each question is answered (desk, expert calls, survey, site visits), shown as a source × question matrix.
- **Workplan.** The phases in order, shown as chevrons. Then a week-by-week schedule with dated milestones (kickoff, interim, final) that fits the client's deadline from the intake.
- **Call counts.** The number of expert calls planned for the project must equal the quantity in section 6's fees.
- **Tag.** Keep the tag at Gap while dates or scope aren't confirmed, and say what needs confirming.

### 6. Team & fees (Your team: mock)

- **SAMPLE marking.** Use mock data, clearly marked SAMPLE on the section and in each table. The consultant's team replaces it.
- **Team.** 2–3 placeholder roles (for example Project lead, Senior consultant, Analyst) with generic descriptions. No real names, and no invented careers of real people.
- **Fees.** A table with item / description / quantity / unit price / amount / total, plus conditions (tax excluded, validity). Quantities must match section 5.

## Executive summary (the storyline)

Before the sections, write `executive_summary`: 4–7 lines that tell the story in order (question → answer → evidence → implication). Follow synthesis-methods §3 and §5:
- **Content.** Each line is a conclusion that answers its question first and carries its key number with its source. Lines that rest on Low-confidence evidence are worded as hypotheses.
- **Reading test.** The section headlines, read in order, should say the same thing as the summary.

## Rework suggestions

Add 3–4 `rework_suggestions`: short, one-click changes the consultant is likely to want for this draft. Make them specific (for example "Focus the hypotheses on footwear" or "Shorten the workplan to 3 weeks"), never generic. Consultants should mostly click, not type.

## Gaps (the hand-off to the next screen)

After the sections, list every gap in the draft. Each gap has four parts:

- **section**: which of the 6 sections it sits in.
- **gap**: what is missing or unverified, stated precisely (for example "Share of cobots in 2024 robot installations in Vietnam" rather than "market data").
- **why_it_matters**: what the proposal can't say until it is closed.
- **who_could_answer**: the kind of person who would know, by role and industry (for example "Former sales manager at a cobot integrator in southern Vietnam"). Never a named person.

Include all of these:
- every "To confirm with experts" item
- every Low or Med confidence hypothesis (an evidence score of 3 or less)
- every estimate whose most sensitive input is Low confidence, or rests on one source
- every client-situation Gap that a market expert (rather than the client) could fill

Leave out items only the client can answer, such as their budget; those stay as Gap in section 2.

## Writing rules (from the ES proposal standard)

- Headlines are so-what messages with the client's benefit as the subject.
- One point per section. Merge thin sections rather than padding them.
- Use the client's terms consistently across sections.
- Use real company names, people and figures only with a source. Otherwise describe by role or business type.
- Numbers (call counts, weeks, fees) match across sections 5 and 6. If one changes, update both.
- On a rework, update everything a change touches (synthesis-methods §6): a changed figure updates the conclusions, estimates, exhibits and executive summary that use it.

## Final check

- The executive summary and the headlines read as the same story; Low-confidence lines are worded as hypotheses.
- Every sub-question has an issue type and a "what would answer it" criterion.
- Every hypothesis has an evidence score, a confidence that matches it (or a reason for the difference), and a "what we can't say yet".
- Every estimate has a definition, at least two approaches (or a "can't build" row), a range, an independence note, and an explanation for any divergence above 1.5×.
- Sections are in the 6-section order, each with the right source tag.
- Section 1 charts are MECE, sourced, dated, and reconcile with each other.
- No intake question is re-asked, and missing information is shown as Gap.
- Every hypothesis has an expert validation point.
- Team and fees are visibly marked SAMPLE.
- Call counts are consistent between the approach and the fees.
- The gaps list covers every "To confirm with experts" item and every Low or Med confidence hypothesis.
- The draft is written in the consultant's voice to their client, and Arches is never pitched inside it.
