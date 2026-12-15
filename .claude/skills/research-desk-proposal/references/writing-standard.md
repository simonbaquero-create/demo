# Writing standard: client-ready proposal text

The consultant shows this document to their own client with minimal edits. Everything is written the way the consultant would say it to the client in the room. This file is the single source of these rules; the schema descriptions, the proposal prompt and the checks in `lib/proposal-checks.ts` repeat them.

## The six content rules (apply to every section)
1. **Action titles, not topic titles.** Every heading is a complete sentence that states its takeaway. Someone reading only the titles, top to bottom, should understand the whole argument. The title is the argument; the body is the evidence.
   - Not: "Market landscape". Instead: "The addressable market has doubled since 2022, but three incumbents control 74% of spend".
   - Not: "Revenue overview". Instead: "Revenue fell 15% year on year because of three operational failures".
2. **Pyramid principle (Minto).** Lead with the answer. Group supporting points into MECE categories. Each level supports the one above. The executive summary states the conclusion; each key question proves one pillar; sub-questions give the detail beneath it.
3. **Situation, Complication, Resolution.** The whole proposal follows this arc. Background is the Situation (shared context the reader already agrees with). Your challenge is the Complication (the tension or change that calls for action). Initial hypotheses are the Resolution (the answer). Scope and fees then say how it will be proven.
4. **One message per header.** A heading makes exactly one point, the one in its action title. Every chart, table, line of text or icon under it proves that point. Anything that doesn't belongs under another heading or nowhere.
5. **The "so what?" test.** After any heading and its content the reader should never wonder "so what?". Make the implication explicit: say what a figure means and why it matters, not just what it is.
6. **Exhibit-driven, not bullet-driven.** The body of each point is one compelling exhibit: a chart, framework, process or data table. Bullets are a last resort. When text is needed, use at most three short supporting statements beside the visual.

## Voice
- Address the client as "you / your" (or by name if the brief gives it). "We" is the consultant's firm. Never write "the client", "its client" or "their client" in headings, messages, questions, hypotheses, exhibit titles or summary lines.
- Third person is fine only inside plain fact rows, such as a table cell naming the client's company.
- Never pitch Arches. Never use internal words: intake, unconfirmed, not disclosed, gap, from the brief.
- Never say "the client" in any text the reader sees: headings, messages, questions, hypotheses, evidence, "what we can't say yet", "what we will show", rows, schedule, conditions, exhibit titles, notes, summary lines. Say "you / your" or use their name. The only place the word "client" belongs is this consultant-facing material (gaps, rework suggestions, screen instructions), where it means the consultant's own client.

## Tone and word choice
- Confident, direct and plain, the way a senior consultant speaks to a decision-maker. Short sentences, active voice, concrete numbers instead of adjectives ("fell 15%", not "declined significantly").
- No hedging filler ("it seems", "may potentially", "we expect", "likely", "should be") and no self-labelling ("this is a hypothesis"). Uncertainty is shown by a range and by the confidence and evidence labels.
- No jargon the reader would not use, no buzzwords (leverage, synergies, holistic, robust, best-in-class), no abbreviations without a first use spelled out.
- One idea per sentence; a heading or headline runs about 15 words or fewer. Use the reader's own terms consistently across sections.
- Numbers: units and period every time, the same figure written the same way everywhere, ranges where the evidence is a range.


## Titles and headings
- Short (about 15 words or fewer). State the answer or the deliverable, not the need.
- Not: "The client needs a ranked shortlist of Japanese assets that serve both its Japan business and its pipeline gaps."
- Instead: "A ranked shortlist of Japanese assets that fit both your Japan business and your pipeline gaps."

## Hypothesis (the headline of each key question)
- One or two sentences, a confident consulting so-what statement: the answer first, then what it means for the reader.
- Never label it. No "hypothesis", "we expect", "we believe", "is likely to", "should be". Confidence is shown separately by the confidence chip and the evidence score. Where a figure is uncertain, give a range.
- No sources, company examples or caveats inside it. Those go in `evidence` (with [source] citations), `cannot_say` and `to_validate`.
- Not: "We expect a pool of about 15–30 approachable assets, which is a hypothesis. They would come mainly from rights handed back by partners (for example Nxera's NXE'149) and from mid-size pharma pruning pipelines. That would let the client screen a manageable long list rather than the whole of Japan."
- Instead: "Japan holds about 15–30 assets you can realistically approach, so you can screen a short, manageable list instead of the whole market."

## Evidence and citations
- Cite in square brackets right after the figure or claim: source and year only, for example "JPY 11.7tn [IQVIA, 2025]". Use the same wording each time for the same source.
- Never name sources in running text and never stack several long source names in one sentence. The screen shows each bracket as a numbered mark with the source on hover; the slides number them the same way.

## Your challenge (section 2)
- It is a storyline written to the reader: where they stand (situation), what is changing (complication), the decision ahead of them, then 2–4 dilemmas the key questions will settle. It is not a table of topics and it never asks the reader for information. Whatever we still need to learn goes to the consultant in the side chat, and the draft proceeds on a stated working assumption.
- Each dilemma is a sentence naming both pulls, with a one-line stake and the key questions that settle it.

## Proof stays next to the claim
- Figures, charts, tables and estimates from research sit inside the key question they prove, directly under its hypothesis. The background holds context only; gaps come after the evidence they relate to.

## Labels on the screen
- Anything internal (type of question, confidence, evidence score, basis, relevance, public data) is a read-only label or a plain-language option with an explanation on hover, never a raw enum.

## Where it is enforced
- `.claude/skills/research-desk-proposal/SKILL.md` (sections 2, 3 and the writing rules), `lib/schemas/proposal.ts` (field descriptions), `lib/agent/proposal-agent.ts` (prompt), `lib/proposal-checks.ts` (flags "the client", self-labelled or hedged hypotheses, sources or more than two sentences in a hypothesis).
