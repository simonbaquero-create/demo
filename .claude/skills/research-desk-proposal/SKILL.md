---
name: "research-desk-proposal"
description: "Draft a consultant's proposal to their client: brief background, client situation, MECE questions leading to hypotheses with supporting charts and tables, approach, mock team & fees, and ranked gaps expert insights could close."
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

## The structure (always in this order)

The proposal tells a story: a short introduction to the market, the client's situation, then the core of the proposal. That core is the key questions, the hypothesis each one leads to, and the charts and tables that support it.

Market facts that support the client's case (for example "Japan's myopia-control market is large and growing") are **hypotheses**, not background. Even with data in hand, they belong in section 3 with a confidence level and what still needs validating.

Each section has a heading, then a 1–2 line so-what message (a conclusion, not a topic label), then its content.

### 1. Background (Public)

A **brief** introduction to the product and the market. It is **not specific to the client's brief**. No analysis and no charts. Facts here are context (what it is, how it is sold, what regulates it, recent dated news). Market sizes, growth rates, shares and any other figure that answers a key question belong in that question's evidence, not here.

- **overview:** 2–4 sentences on what the product is and how it's used.
- **facts:** 4–8 sourced key facts about the market, such as:
  - approval or regulatory status;
  - how the product is sold and used;
  - market structure;
  - recent news (dated).
  Each fact has a source and an access date.

### 2. Your challenge (the storyline)

This section is what the client reads first. It is **not a form and not a list of things we still need to ask**. It tells the client's story back to them in consulting style, as the Complication of the proposal's Situation, Complication, Resolution arc, and ends by naming the dilemmas the hypotheses will settle. The label on screen is "Your challenge".

- **Tag:** `Public` (it comes from the consultant's brief and public information), never `Gap`.
- **Headline and so-what:** an action title that states the core tension ("You must pick a first segment and a route before the window closes"), and one sentence on why it matters. Written to the client ("you / your").
- **situation:** 2–3 sentences on where they stand today, in context both sides already agree on. Draw on the intake and public information.
- **complication:** 1–3 sentences on what has changed or is in tension, so that the decision cannot wait.
- **decision:** the decision in one sentence ("Whether to enter Japan first, and through which route.").
- **dilemmas:** 2–4 real dilemmas, each a choice with two pulls the client must settle before the decision (for example "A distributor is fast but gives up control of the customer; your own team is slow but keeps it"). They are MECE, each has a one-line `stake` (what it costs if decided without evidence) and `tested_in` (the key question ids that resolve it). Every key question in section 3 should resolve at least one dilemma, so the story leads into the hypotheses.
- **Wording.** Plain sentences written to the client, in their own terms. Never questions, never internal words such as "intake", "unconfirmed", "not disclosed", "gap" or "from the brief". Keep the client anonymous if the intake says so.
- **Do not put missing facts in this section.** Do not write "Could you share…" rows. What we still need to learn from the consultant about their client goes in `consultant_questions` (below); write the draft on the most reasonable working assumption, and put anything the client must confirm in `approach.to_confirm`.
- **why_us** (optional): 2–4 short "Why [the consultant's firm]" points. Keep them generic, start each with "SAMPLE:", and leave the list empty if nothing fits. The screen shows them beside the storyline.

#### consultant_questions (side chat, not in the document)

Write 0–5 questions, ranked by how much the answer would change the challenge, the hypotheses or the gaps. They are asked in a chat on the left of the screen, one at a time, and every one can be skipped.

- Ask only what only the consultant knows about their client and that would change something: decision timing, segments or options already chosen, inbound interest or past attempts, constraints (budget, headcount, payback), who leads the work. Never ask what the intake already answered.
- Each has a short `question`, a one-line `why` (what it changes), the `affects` (question ids, or "challenge", "approach", "fees"), and 2–4 MECE `options` specific to this case. For facts only the consultant knows (names, team, budget) leave `options` empty.
- Always write `answer: ""`, `status: "open"` and `applied: false`.
- **Second iteration.** When the consultant's answers come back, update the challenge, key questions, hypotheses, evidence, approach, fees and gaps the answers change. Re-rank the gaps. A skipped question changes nothing: keep the working assumption. Research stays quick: only where an answer names something new, at most three searches, no deep research. Ask no new questions.

### 3. Initial hypotheses (the core)

Work back from the client's decision. Set **2–5 key questions** that together answer it, MECE (synthesis-methods §1):
- answering every question answers the decision;
- the questions don't overlap.

Write the cut in `mece_cut`, for example "market size → competition → regulation → channel".

For each question (Q1, Q2…):

- **question:** tied directly to the client's decision.
- **issue_type:** numbers, regulation or judgement.
- **hypothesis:** the answer you expect, written as a confident consulting **so-what statement** the client can read as the headline of this question. A hypothesis is expected even when the evidence is thin.
  - **One or two sentences**: first the answer, then what it means for them ("so what"). Active voice, plain words, written to the client ("you / your").
  - **Never label it.** Do not write "hypothesis", "we expect", "we believe", "is likely", "should be" or "which is a hypothesis". How sure we are is shown separately by the confidence and evidence score, so the sentence itself states the point directly. Where a figure is uncertain, give a range ("about 15–30 assets").
  - **No evidence, sources, company examples or caveats in it.** Those go in `evidence` (with [source] citations), `cannot_say` and `to_validate`. Do not use "the client".
  - Not: "We expect a pool of about 15–30 approachable assets, which is a hypothesis. They would come mainly from rights handed back by partners (for example Nxera's NXE'149) and from mid-size pharma pruning pipelines. That would let the client screen a manageable long list rather than the whole of Japan."
  - Instead: "Japan holds about 15–30 assets you can realistically approach, so you can screen a short, manageable list instead of the whole market."
- **sub_questions:** split until one kind of source can answer each one, with "what would answer it" (for example "Interview: …" or "Desk: …").
- **evidence:** what public data shows so far, with sources. **Cite in square brackets right after the figure or claim, source and year only** ("Sales reached JPY 11.7tn [IQVIA, 2025]"). Never name sources in running text and never put several long source names in one sentence. The screen turns each bracket into a small numbered mark with the source on hover, so keep the sentence readable without it. Use the same wording each time you cite the same source. Do the same in an estimate's `method` and `inputs`: "JPY 11.7tn [IQVIA, 2025] × 18.7% [Mordor, 2025]".
- **evidence_score** (0–5) and **confidence:** from the synthesis-methods §2 table. 4–5 is High, 3 is Med, 1–2 is Low.
- **Keep the proof next to the claim.** Every figure, chart, table and estimate from research lives inside the key question it proves: the sourced figures in `evidence`, the charts and tables in `exhibits`, the triangulated numbers in `estimates`. Never park research figures or charts in the background, the summary or elsewhere, where they look unlinked. On screen they appear directly under the hypothesis, before the sub-questions; the gaps for a question come after its evidence.
- **exhibits:** 0–3 charts or tables that support or test this hypothesis, following references/chart-rules.md. Choose the chart from the message.
  - Use real sourced figures. Where the data runs out, show ranges or a frame, and say what's missing in the note.
- **estimates:** if the hypothesis needs a figure no official source gives (market size, share, revenue), triangulate it (synthesis-methods §4).
  - Record a definition, at least two approaches, a range, the independence of the approaches, and the most sensitive input.
  - If that input is Low confidence, show the range only.
- **exhibit_suggestions:** 1–3 more exhibits that would help prove this hypothesis to the client. Give each one:
  - a title, a chart type, what it argues and the figures it would use;
  - a data status: ready, partial or needs_experts;
  - what's missing.
  Include ones that need experts. They show the client what the project will deliver.
- **cannot_say:** what we can't say yet. Never empty.
- **to_validate:** what we must show the client to validate the hypothesis. Focus on this even when confidence is low: name the data or insight that would settle it.

### 4. Scope of work (Gap until confirmed)

How the consultant's team will run the project for the client.

- **Approach.** How each question is answered (desk, expert calls, survey, site visits), shown as a source × question matrix with one row per Q.
- **Workplan.** The phases in order, shown as chevrons. Then a week-by-week schedule with dated milestones (kickoff, interim, final) that fits the client's deadline from the intake.
- **Call counts.** The number of expert calls planned for the project must equal the quantity in section 5's fees.
- **Tag.** Keep the tag at Gap while dates or scope aren't confirmed, and say what needs confirming.

### 5. Team & fees (Your team: mock)

- **SAMPLE marking.** Use mock data, clearly marked SAMPLE on the section and in each table. The consultant's team replaces it. The section heading is still an action title that starts with "SAMPLE:", for example "SAMPLE: A four-person team delivers this in six weeks for a fixed fee".
- **Team.** 2–3 placeholder roles (for example Project lead, Senior consultant, Analyst) with generic descriptions. No real names, and no invented careers of real people.
- **Fees.** A table with item / description / quantity / unit price / amount / total, plus conditions (tax excluded, validity). Quantities must match section 4.

## Executive summary (the storyline)

Before the sections, write `executive_summary`: 4–7 lines that tell the story in order (question → answer → evidence → implication). Follow synthesis-methods §3 and §5:
- **Content.** Each line is a conclusion that answers its question first and carries its key number with its source. Lines that rest on Low-confidence evidence are worded as hypotheses.
- **Reading test.** The section headlines, read in order, should say the same thing as the summary.

## Rework suggestions

Add 3–4 `rework_suggestions`: short, one-click changes the consultant is likely to want for this draft. Make them specific (for example "Focus the hypotheses on footwear" or "Shorten the workplan to 3 weeks"), never generic. Consultants should mostly click, not type.

## Gaps (the hand-off to the next screen)

After the sections, list every gap in the draft. Each gap has four parts:

- **section**: which section it sits in (usually hypotheses).
- **gap**: what is missing or unverified, stated precisely (for example "Share of cobots in 2024 robot installations in Vietnam" rather than "market data").
- **why_it_matters**: what the proposal can't say until it is closed.
- **who_could_answer**: the kind of person who would know, by role and industry (for example "Former sales manager at a cobot integrator in southern Vietnam"). Never a named person.
- **relevance**: High, Med or Low, for how much the client's decision depends on closing it.
- **online_data**: none, thin or some, for how much usable public data your searches found.
- **q_id**: the question it belongs to. Always set it for gaps in the hypotheses; the screen shows each gap inside that question, next to its evidence.
- **sub_id**: the sub-question it belongs to (for example "Q1.2") when closing it would answer one specific sub-question; otherwise empty. The screen shows the gap directly under that sub-question, so attach each gap to the narrowest sub-question it fits.

Order the gaps by priority. High relevance with little online data comes first, because that's where expert insights add the most. The app also sorts them this way.

Include all of these:
- every Low or Med confidence hypothesis (an evidence score of 3 or less), tied to its question through `q_id`
- every exhibit suggestion that needs experts
- every estimate whose most sensitive input is Low confidence, or rests on one source
- every client-situation Gap that a market expert (rather than the client) could fill

Leave out items only the client can answer, such as their budget; those stay as Gap in section 2.

## Writing rules (from the ES proposal standard)

**Read `references/writing-standard.md` and apply it to everything you write.** In short: action titles that are complete sentences (reading only the titles tells the whole story); pyramid structure (the answer first, MECE support beneath); the proposal follows Situation (Background), Complication (Your challenge), Resolution (Initial hypotheses); one message per heading; every heading passes the "so what?" test; each point is carried by one exhibit and bullets are a last resort (at most three short statements beside it); confident, plain tone; and the words "the client" never appear in text the reader sees.

- **Client-ready wording.** The consultant will show this to their client with minimal edits, so every heading, so-what, question, hypothesis, exhibit title and summary line is written the way the consultant would say it to the client in the room: address the client as "you / your" (or by name if the intake gives it), and use "we" for the consultant's firm. Never write about "the client" or "its/their" client. Headlines are so-what messages with the client's benefit as the subject, short (about 15 words or fewer), and state the answer or the deliverable, not the need.
  - Not: "The client needs a ranked shortlist of Japanese assets that serve both its Japan business and its pipeline gaps."
  - Instead: "A ranked shortlist of Japanese assets that fit both your Japan business and your pipeline gaps." or "We will rank Japanese assets by fit with your Japan business and pipeline gaps."
  - Third-person is fine inside neutral rows of facts (for example a table cell naming the client's company), never in titles or messages.
- One point per section. Merge thin sections rather than padding them.
- Use the client's terms consistently across sections.
- Use real company names, people and figures only with a source. Otherwise describe by role or business type.
- Numbers (call counts, weeks, fees) match across sections 4 and 5. If one changes, update both.
- On a rework, update everything a change touches (synthesis-methods §6): a changed figure updates the conclusions, estimates, exhibits and executive summary that use it.

## Final check

- The executive summary and the headlines read as the same story; Low-confidence lines are worded as hypotheses.
- Background is brief, sourced and not specific to the client's brief, with no analysis or charts.
- There are 2–5 key questions, MECE, with the cut stated.
- Every question has a hypothesis, an evidence score with a matching confidence (or a reason for the difference), "what we can't say yet" and "what we need to show the client".
- Every exhibit sits under the hypothesis it supports, is sourced and dated, and passes the chart rules.
- Every estimate has a definition, at least two approaches (or a "can't build" row), a range, an independence note, and an explanation for any divergence above 1.5×.
- No intake question is re-asked, and missing information is shown as Gap.
- Team and fees are visibly marked SAMPLE, and call counts are consistent between the approach and the fees.
- The gaps list covers every Low or Med confidence hypothesis and every exhibit that needs experts, ranked by priority.
- The draft is written in the consultant's voice to their client, and Arches is never pitched inside it.
