# Arches Research Desk

Next.js + Claude Agent SDK. A tool for consultants writing proposals to their clients, with Arches (an expert network) drafting and pointing out where expert insights would help. Live so far:

- **Home and intake (Figma 01 → 01a)**, at `/`: the consultant describes their client's request. The `client-request-intake` skill asks follow-up questions as the conversation needs (about 5 is a benchmark, not a limit) (using quick web searches to make them precise), plays back a summary to confirm, and the confirmed brief is saved as a project (`/projects/<id>`).
- **Proposal (screen 2)**, at `/projects/<id>`: Arches drafts the consultant's proposal and its gaps; everything is editable and can be reworked.

## Run it

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # checks that invented numbers are caught
```

Visitors can also enter their own Anthropic and Crustdata keys under **API keys** in the top bar. They are kept in the browser's local storage, sent as request headers, used for that request only (`lib/request-keys.ts`) and take precedence over the env keys.

Node 18+ is required (the Agent SDK runs the bundled Claude Code binary on the server).

## How the intake works

The rules live in the skill, not in the code: `.claude/skills/client-request-intake/SKILL.md`. Edit that file to change what Arches asks; the screen follows.

```
Home box / answers (components/HomeIntake.tsx)
  └─ POST /api/intake { messages, stage, questionsAsked, forceSummary }  → server-sent events   app/api/intake/route.ts
       └─ runIntakeAgent()                                                    lib/agent/intake-agent.ts
            query("/client-request-intake …") with settingSources: ["project"],
            skills: ["client-request-intake"], tools: ["Skill", "WebSearch"]  → no shell or files
            each web search streams to the screen as "Looking up: …"
            output = IntakeTurn: reply, next question, playback summary, brief
       └─ applyIntakeRules(): enforces the skill's flow in code                lib/intake-rules.ts
            ask (one question per turn, at most 5) → confirm (doesn't count) → done
       └─ on "done": projectStore.create(brief)                               lib/store/projects.ts
```

Projects are stored as JSON files in `.data/projects` (or `$DATA_DIR/projects`). `ProjectStore` is the only place that touches storage, so replace `FileProjectStore` with a database for production.

## The workflow

Research Desk is for **consultants** writing proposals to **their own clients**. Arches is an expert network, so the tool drafts the consultant's proposal and then shows where expert insights would make it sharper.

1. **Intake (screen 1).** The consultant describes the client's request. The `client-request-intake` skill asks questions as the conversation needs (about 5 is a benchmark, not a limit), using quick web searches to make them sharper, and saves a brief.
2. **Proposal (screen 2).** Arches drafts the consultant's proposal to their client and lists the gaps in it.
3. **Close the gaps (screen 3).** Arches proposes expert insights (an AI interview, a B2B survey or an expert call) for each gap, so the consultant can request them before sending.

## How the proposal works (screen 2)

**Draft my proposal** runs the `research-desk-proposal` skill (`.claude/skills/research-desk-proposal/SKILL.md`) through the Agent SDK. The skill has web search and fetch, plus an in-process `arches` MCP server with `get_intake_brief`.

The proposal tells a story (`lib/schemas/proposal.ts`):
1. **Background:** a brief, non-client-specific introduction. What the product is and how it's used, plus sourced key facts: approval status, how it's sold, recent news.
2. **Client situation**, from the intake.
3. **Questions & hypotheses, the core.** 2–5 MECE key questions. Each one has:
   - the hypothesis it leads to;
   - the charts, tables and triangulated estimates that support it;
   - an evidence score out of 5 and a confidence level;
   - what we can't say yet, and what we need to show the client to validate it.
   Market facts that support the client's case live here as hypotheses, not in Background.
4. **Approach & workplan**, then 5. **Team & fees (SAMPLE)**.

Plus an executive summary and the **gaps**, ranked by priority (`lib/gap-priority.ts`): relevance to the client's decision × how little data exists online. They hand off to screen 3.

**Everything on the page is editable:** headings, so-whats, tags, table cells, chart data, lists, fees and the gaps. You can also add or remove rows.
- Edits save automatically (`PUT /api/projects/:id/proposal`) and are highlighted against Arches' draft. The project keeps both versions: `model_version` and `current`.
- **Rework with my edits** sends the diff, plus an optional note, back to the skill as decisions (`POST … {mode:"rework"}`). The skill keeps every edited value and rebuilds whatever depends on it.

`lib/proposal-checks.ts` runs the skill's final check after every save and every run. It checks that:
- call counts match between the approach and the fees;
- fees add up;
- team & fees is marked SAMPLE;
- every hypothesis has an expert validation point;
- every exhibit has a source and access date;
- every Low or Med confidence hypothesis appears in the gaps list.

## How closing the gaps works (screen 3)

`/projects/<id>/experts` asks, gap by gap: **How do you want to close this gap?**

When the consultant presses **Plan how to close these gaps**, each gap first gets an **independent web re-check** (`lib/agent/gap-check-agent.ts`). These run as separate fresh runs, a few in parallel, and each reports still open, partly answered or answered online, with sources. Gaps are re-ranked with the result, and an answered gap gets the lightest method or none.

The `research-desk-expert-calls` skill then plans each gap, highest priority first.

**What the skill does for each gap in the proposal:**
- recommends a method: **AI interview** (preview), **B2B survey** or **expert call**, from `lib/offerings.ts`;
- drafts 2–4 questions from the hypotheses;
- defines who we will ask, and searches Crustdata for that profile. The request is `POST /person/search` with `search: {query, mode: "semantic"}`, `fields: ["fit", "basic_profile"]`, limit 50, search only: 0.03 credits per result. Set `CRUSTDATA_INCLUDE_EMPLOYMENT=1` to add company names (premium, +0.1 credits per result); otherwise the company is read from the headline.

Across all gaps it picks the **5–10 most relevant profiles**. For an expert call, the gap's hand-picked profiles appear under "Who we will ask".

**What the consultant does:**
- picks a method and edits the questions and the target profile;
- **Add to workplan only** writes a line into the proposal's schedule;
- **Send to client portal** also records the request for Arches to confirm and launch.

Nothing reaches experts automatically.

**Typical lead times** are in `lib/offerings.ts` (`leadTimeDays`). They are `null` until you fill them in, and the screen shows "confirmed by Arches" rather than inventing a number.

**Privacy:**
- names, links and contact details are stripped before results reach the model;
- people at the consultant's client are hidden;
- Crustdata ids stay on the server (`expert_calls.candidates`);
- profile facts always come from the search result;
- checks: `lib/expert-calls-checks.ts`.

## Exhibits: suggest, add, redraw (screen 2)

- **Suggested exhibits.** The skill also suggests 3–5 exhibits for a more convincing pitch, each marked *Data ready*, *Partial data* or *Needs experts*.
  - **Add** builds the exhibit from the proposal's figures. Where the data runs out, it shows ranges or a frame with empty values.
  - An exhibit that needs experts also adds its missing data to the gaps list, which feeds screen 3.
- **Redraw any exhibit by describing it** (the Figma 02a edit box). Arches rebuilds the exhibit from the proposal's figures and explains why the chart fits the section's message.
  - If the request needs new data, it may search the web, but every new figure needs a source and an access date (`lib/verify-exhibit.ts`).
  - The redraw is applied as the consultant's own edit, so it autosaves and counts as their decision when the proposal is reworked.

## Slides and PowerPoint export (screen 2)

- **Document / Slides.** The toggle above the proposal switches to a slide view. It's built from the same slide model as the export (`lib/slides.ts`), so edits show in the slides as you type. The order follows the consulting proposal format: title → summary → background → our understanding (client situation | why us) → one slide per hypothesis (argument and estimate on the left, chart on the right, or a dashed "exhibit to come") → what we'll validate → scope of work → team & fees (SAMPLE).
- **Download PowerPoint** (`GET /api/projects/:id/proposal/pptx`, `lib/pptx.ts`, pptxgenjs). Charts and tables are native, editable PowerPoint objects, with axes from 0, thousands separators, and sources in the footer.
- **Your firm's template.** Upload a .pptx or .potx (`POST /api/template`, `lib/template.ts`). The export uses its theme colours, heading and body fonts, and slide size. pptxgenjs can't reuse a template's slide masters, so layouts follow Arches' standard.

## Close the gaps: feedback and screening

- Each expert has one-click **More like this** / **Not relevant** buttons. **Search again with my feedback** re-runs the Crustdata search toward the ones you liked and away from the ones you didn't.
- Each expert profile carries 2–3 **screening questions** specific to the proposal, editable under the profile.

## Gaps sit next to the evidence

Each gap is shown and edited inside the question it belongs to, under the sub-question it would answer (`sub_id`), or at the end of the question (`q_id`). Sub-questions are always visible. The "Gaps to close before you send" section is an overview with jump links; only gaps that fit no question are edited there. The next screen still receives the full ranked list.

## Writing standard (client-ready text)

The proposal is shown to the consultant's own client with minimal edits, so all text follows `.claude/skills/research-desk-proposal/references/writing-standard.md`: it speaks to the client as "you", titles state the answer, each hypothesis is a confident one- or two-sentence so-what with no "hypothesis" label, hedging, sources or examples, and sources are cited as `[Source, year]` (shown as numbered hover marks). The proposal agent receives that file with every run, and `lib/proposal-checks.ts` flags breaches in the check list.

## Chart and table checks

Every exhibit is checked against the ES Toolkit's chart and table rules (es-deck `review-points.md` §3–4 and `visual-patterns.md`), written up in `.claude/skills/research-desk-proposal/references/chart-rules.md`.
- **The agents follow the rules.** Both the proposal agent and the redraw agent get them in their prompts.
- **Code checks them** (`lib/exhibit-sanity.ts`):
  - unit, period, source and access date;
  - a message title, not a topic;
  - rankings sorted largest first, years in order;
  - at most 4 series and 12 categories;
  - mixed-unit values, negatives in stacked bars, shares that don't add to 100;
  - in tables: units in the header, thousands separators, empty cells.
- **Where results show.** On each exhibit as "Chart check: N to fix, N to check". Anything that must be fixed also rolls up into "Check before sending".
- **Rendering follows the ES conventions:** axes start at 0, labels use thousands separators, table rows are numbered, numeric columns are right-aligned.

## Design notes

- **One type scale** (page title, section title, subtitle, body, caption), with no decorative uppercase.
- **A steps bar** (Brief → Proposal → Close gaps) on every project screen.
- **Real tables** for tabular data.
- **Motion** marks creation, not decoration: screens rise in, draft sections appear in reading order, chart bars grow from the baseline and lines draw, table rows slide in, and switching gaps crossfades. Everything is off under `prefers-reduced-motion`.

## Where things go next

| Next step | Where |
|---|---|
| Connect Arches primary data (EKB transcripts, screening answers) as tools, so proposals and gap plans can cite it | a new MCP tool beside `get_intake_brief` / `get_proposal` |
| Feed results from AI interviews, surveys and calls back into Section 4 and update evidence scores | `expert_calls.choices` → proposal hypotheses |
| Fill in typical lead times per method | `lib/offerings.ts` |
| Add sign-in so projects belong to a user | `AppShell`, `ProjectStore` |
| Move storage from JSON files to a database | `lib/store/projects.ts` (same `ProjectStore` interface) |

The app runs on real data only: projects are created from the intake chat, and test fixtures (`lib/fixtures/`) are used only by tests.

## Your challenge and the side chat

- Section 2 is a storyline, not a questionnaire: **situation, complication, the decision, then 2-4 dilemmas**, each settled by one or more key questions. It follows Situation, Complication, Resolution; the hypotheses are the Resolution.
- What Arches still needs to learn about the client is never written into the document. It becomes up to 5 **questions for the consultant**, asked one at a time in a chat on the left of the proposal screen with one-click MECE suggestions. Every question can be skipped. The draft proceeds on stated working assumptions.
- When the consultant is done, **Update my proposal** runs a short second iteration (`mode: "answers"`): the challenge, key questions, hypotheses, approach, fees and gaps are adjusted to the answers, with quick web research only where an answer names something new (max 3 searches, no deep research). It asks no new questions.
- Research figures, charts and estimates live inside the key question they prove, directly under its hypothesis; its gaps come after the evidence.

## Hosting on Vercel (or any host without a persistent disk)

Projects are files by default, which disappear between requests on Vercel (the project page then shows "We couldn't find this project"). To host it:

1. In Vercel, open the project, go to **Storage**, add **Upstash Redis** and connect it to the project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`. The app then keeps projects (and the PowerPoint template colours) in Redis.
2. Add `ANTHROPIC_API_KEY` (and `CRUSTDATA_API_KEY` if used) under **Settings, Environment Variables**.
3. Add `APP_PASSWORD` under the same settings. Every page and API call then asks for that password. Do this for any hosted copy: without it, anyone with the link can use your API key and see every project.
4. Redeploy so the new variables apply.

A single project is stored as one value of a few hundred KB. Keep the Upstash plan's per-request size limit in mind (1 MB on the free plan).

