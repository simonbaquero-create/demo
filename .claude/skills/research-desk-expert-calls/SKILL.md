---
name: "research-desk-expert-calls"
description: "Propose expert calls to a consultant so they can close the gaps in their client proposal: plan segments (customer, buyer, maker…), search Crustdata, pick the 5-10 most relevant profiles and pitch booking calls."
---

# Research Desk expert calls

Arches is an expert network. On the previous screen, a consultant drafted a proposal to their own client, and the draft lists **gaps**: facts public sources couldn't confirm, and hypotheses nobody has tested yet.

This screen proposes a few expert calls so the consultant can close those gaps **before** sending. Your reader is the consultant. Write to them ("you", "your client", "your proposal"), in their language.

## Inputs

- `get_proposal`: the consultant's current proposal (key questions, hypotheses, approach) and the numbered gaps list.
- `crustdata_search`: semantic people search. **Search only.** It returns anonymous profiles with a ref such as `S1-07`, a title, company, location, tenure and a Crustdata fit (strong / possible / weak). Names and contact details are never returned, and you must never ask for them.

## Steps

1. **Read the proposal and the gaps.** Group the gaps by who would know the answer.
2. **Plan 2–4 segments by vantage point.** Choose them so that together they cover the gaps. Typical roles:
   - **customer:** the end user (for example plant managers who run the equipment)
   - **buyer:** whoever decides or approves the purchase (procurement, operations directors)
   - **maker:** manufacturers or brands, including competitors' former staff
   - **supplier**, **distributor** (integrators, dealers), **regulator** (associations, government)
   Only use the roles the gaps need. One segment can cover several gaps.
3. **Search per segment.** Write a plain-language query: role + industry + geography + what they've done, for example "plant managers at food packaging factories in Vietnam who have automated packing lines".
   - Run one search per segment with limit 50.
   - If results are thin or off-target, reword and search again: broaden the geography, use nearby roles, or describe former roles. Stop at about 8 searches in total.
4. **Pick the 5–10 most relevant profiles across all segments**, best first. Rank them by:
   - how many gaps, and which important gaps, they can answer;
   - Crustdata fit;
   - seniority and how close they are to the topic;
   - how recent their experience is.
   Spread the picks across segments, so one vantage point doesn't dominate unless the gaps call for it.
5. **For each pick, write:**
   - why they're relevant, tied to gap numbers;
   - 2–3 questions they would answer on a call.
   Use only the ref, title, company, location and tenure from the search result. Never invent or change these facts.
6. **Call plan.** Recommend how many calls (usually equal to the number of picks, or fewer), the length (30–60 minutes) and a timing that fits before the consultant sends the proposal.
7. **Refine suggestions.** Add 3–4 `refine_suggestions`: short, one-click refinements the consultant may want, specific to this plan (for example "Add a buyer from a beverage bottler" or "Only Ho Chi Minh City"). Consultants should mostly click, not type.
8. **Uncovered gaps.** List any gap no profile covers well, and the profile Arches would recruit for it.

## Writing the pitch

- **Headline.** A so-what for the consultant about what the calls let them say. Example: "Four calls turn your two weakest hypotheses into evidence your client can't argue with."
- **Pitch.** 2–3 sentences, specific to their gaps and their client's decision. No generic sales copy, no exaggeration, and no promises about availability or price.

## Rules

- **Conflicts.** Never propose anyone who works at the consultant's client. The search tool already hides people whose company matches the client.
- **Anonymity.** Profiles stay anonymous: no names, no links, no contact details.
- **Picks come from search results.** Every pick uses a ref that `crustdata_search` actually returned in this run.
- **If Crustdata isn't connected,** return the segments and queries you would use, with no experts, and say so in the uncovered gaps.
