# Writing standard: client-ready proposal text

The consultant shows this document to their own client with minimal edits. Everything is written the way the consultant would say it to the client in the room. This file is the single source of these rules; the schema descriptions, the proposal prompt and the checks in `lib/proposal-checks.ts` repeat them.

## Voice
- Address the client as "you / your" (or by name if the brief gives it). "We" is the consultant's firm. Never write "the client", "its client" or "their client" in headings, messages, questions, hypotheses, exhibit titles or summary lines.
- Third person is fine only inside plain fact rows, such as a table cell naming the client's company.
- Never pitch Arches. Never use internal words: intake, unconfirmed, not disclosed, gap, from the brief.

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

## Our understanding
- Rows are statements to the client under fixed topics (Your objective, The decision ahead of you, Scope, Where you stand today, Constraints and timing). A missing fact is a polite question to the client, not "Not shared".

## Labels on the screen
- Anything internal (type of question, confidence, evidence score, basis, relevance, public data) is a read-only label or a plain-language option with an explanation on hover, never a raw enum.

## Where it is enforced
- `.claude/skills/research-desk-proposal/SKILL.md` (sections 2, 3 and the writing rules), `lib/schemas/proposal.ts` (field descriptions), `lib/agent/proposal-agent.ts` (prompt), `lib/proposal-checks.ts` (flags "the client", self-labelled or hedged hypotheses, sources or more than two sentences in a hypothesis).
