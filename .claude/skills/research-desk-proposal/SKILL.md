---
name: "research-desk-proposal"
description: "Build a Research Desk proposal in 7 fixed sections (market background, client situation, key questions, hypotheses, approach, expert sample via Crustdata search, mock team & fees), each tagged by source."
---

# Research Desk proposal

Turns a client's research request into the proposal shown in the Research Desk "Proposal outline" panel. It adapts the ES proposal standard (proposal-structure.md: so-what lines, dense pages, consistent numbers, client language) to a consulting-style proposal built from desk research, Arches primary data and a quick expert search.

The client is usually a consultant. Arches sells expert access, so the proposal must make the value of experts visible: never present desk research as a substitute for experts, and flag gaps that experts should fill.

## Inputs

1. **Intake brief (first screen).** The answers the client already gave in the intake chat (who they are, their context, intent, scope, deadline). Do not ask these again. If something essential is missing, list it as a Gap instead of asking.
2. **Research already done.** Web search results and public information gathered for this request, plus any Arches primary data (EKB transcripts, past screening answers, network, archive).
3. **Crustdata** for the expert sample (search only, see section 6).

## Source tags

Every section header carries one tag, matching the panel legend:

| Tag | Meaning |
|---|---|
| Public | Only public sources (web, reports, filings, statistics) |
| Arches | Arches primary data (EKB, expert network, archive, Crustdata search) |
| Public + Arches | Both |
| Gap | Not enough evidence yet; says what is missing and who could fill it (usually experts) |
| Your team | Supplied by the user's own team; in this skill, mock data clearly marked SAMPLE |

Inside sections, label every figure, chart and table with its source and access date. Never mix an unsourced number into a sourced chart.

## The 7 sections (always in this order)

Each section = a heading, a 1–2 line so-what message (a conclusion, not a topic label), then the supporting tables or charts.

### 1. Background & market (Public + Arches)

A consulting-style overview of the market from the web search and the public information already found.

- Structure the market MECE: pick one cut that covers the whole market with no overlap (e.g. value chain stages, segments by end use, regions summing to the total) and keep the same cut through every chart in the section.
- Typical exhibits: market size and growth (bar/line), segment or regional split (stacked bar or table that sums to 100%), value chain map, key players table (player × segment × share/position), drivers and constraints table.
- Every chart states its unit, year and source. Totals must reconcile across exhibits; if sources disagree, show the range and say so rather than picking silently.
- Only use figures whose source and recency were checked. Mark anything older than ~2 years or likely changed by new regulation.
- Put recent developments that public sources can't yet explain into a short "To confirm with experts" box (feeds sections 4 and 6).

### 2. Client situation (Public + Arches)

Fill from the intake brief, plus public information on the client's company where relevant.

- Rows: who the client is / their client's situation (if a consultant) / what decision is at stake and by when / scope (geography, segment, time frame) / constraints (budget, deadline, sensitivities).
- Use the client's own words and terms from the intake. Keep the end client anonymous if the intake says so.
- Missing items are listed as Gap, not invented.

### 3. Key questions (Public + Arches)

The questions this project answers, derived from the research and the client's decision.

- Issue tree: 2–4 key questions → sub-questions, numbered (Q1, Q1.1 …). MECE at each level.
- Each sub-question names who and what precisely; no vague, undefined terms.
- Mark per sub-question the main source: desk / expert interview / both.

### 4. Initial hypotheses (Arches)

One hypothesis per key question (or important sub-question).

- Table: Q no. / hypothesis / supporting evidence so far (with source) / confidence (High / Med / Low) / what an expert must validate.
- Points needing expert validation are covered in detail here; this is where the case for interviews is made.

### 5. Approach & workplan (Gap until confirmed)

- Approach: how each Q is answered (desk, expert calls, survey, site visits), shown as a source × question matrix.
- Workplan: phases in order as chevrons, then a week-by-week schedule with dated milestones (kickoff, interim, final) that fits the client's deadline from the intake.
- Expert call counts here must equal the counts in sections 6 and 7.
- Tag Gap while dates or scope are not confirmed by the client, and say what needs confirming.

### 6. Expert sample (Arches)

A quick illustration of who could be interviewed, from a semantic search in Crustdata.

- **Search only. Never call enrichment endpoints** (no emails, phones or contact enrichment). Use only what the search results return.
- Build 2–4 searches from the key questions: one per expert segment (e.g. former manager at a target player, supplier side, customer side, regulator/association). Use plain-language role + industry + geography queries.
- Show per segment: profile ID (renumbered 1, 2, 3…), current/former title, company type or company, country, tenure, and a one-line relevance note tied to a Q number. Do not show names or LinkedIn URLs.
- If a candidate works at the client or the client's end client, ask the user before showing them.
- So-what line: how many profiles found per segment, and that this is an indicative sample; Arches will recruit and screen to the final count. Note segments with thin results as Gap for custom recruiting.
- Keep segments and counts consistent with sections 5 and 7.

### 7. Team & fees (Your team — mock)

- Use mock data, clearly marked SAMPLE on the section and in each table.
- Team: 2–3 placeholder roles (e.g. Project lead, Research analyst, Expert network manager) with generic descriptions; no real names or invented careers of real people.
- Fees: item / description / quantity / unit price / amount / total, plus conditions (tax excluded, billed on calls actually completed, validity). Quantities match sections 5 and 6. Fees are placeholders until the team replaces them.

## Writing rules (from the ES proposal standard)

- Headlines are so-what messages with the client's benefit as subject.
- One point per page or section; merge thin sections rather than padding.
- Use the client's terms consistently across sections.
- Real company names, people and figures only with a source; otherwise describe by role or business type.
- Numbers (counts, weeks, fees) match across sections 5, 6 and 7. If one changes, update all three.

## Final check

- Sections in the 7-section order, each with the right source tag.
- Section 1 charts are MECE, sourced, dated and reconcile with each other.
- No intake question re-asked; missing info shown as Gap.
- Every hypothesis has an expert validation point.
- Crustdata used for search only; no names or contact data shown.
- Team and fees visibly marked SAMPLE.
- Call counts consistent across approach, expert sample and fees.