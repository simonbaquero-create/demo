# Arches Research Desk

Next.js + Claude Agent SDK. A tool for consultants writing proposals to their clients, with Arches (an expert network) drafting and pointing out where expert calls would help. Live so far:

- **Home and intake (Figma 01 → 01a)**, at `/`: the consultant describes their client's request. The `client-request-intake` skill asks up to 5 follow-up questions (using quick web searches to make them precise), plays back a summary to confirm, and the confirmed brief is saved as a project (`/projects/<id>`).
- **Proposal (screen 2)**, at `/projects/<id>`: Arches drafts the consultant's proposal and its gaps; everything is editable and can be reworked.
- **Editable chart box (Figma 02a)**, at `/projects/vietnam-e2w/proposal`: the consultant writes what chart they want, the agent rebuilds it from the project's own labelled data, and the chat explains why that chart fits the slide.

## Run it

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # checks that invented numbers are caught
```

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

## How a chart update works

```
Chart box (components/ProposalSlide.tsx)
  └─ POST /api/chart  { projectId, slideId, request }        app/api/chart/route.ts
       └─ runChartAgent()                                     lib/agent/chart-agent.ts
            ├─ query() with tools: []  → no shell, files or web
            ├─ mcpServers.research    → read-only project tools  lib/agent/research-tools.ts
            │    get_slide_context · list_datasets · get_dataset · get_value_chain · list_sources
            └─ outputFormat: ChartSpec (JSON Schema, draft-07)  lib/schemas/chart.ts
       └─ verifyChart(): every number, range, player and source must exist in the data   lib/verify-chart.ts
  ← server-sent events: progress (chat steps) → chart + rationale, or error
```

- **No invented figures.** The agent can only read project data through the research tools, and `verifyChart` rejects any number not in a dataset. A rejected chart is not shown; the chat says why.
- **Rationale in chat.** `ChartSpec.rationale` explains why the chart suits the slide's argument and key points; `unsupported_requests` lists anything asked for that the data can't support.
- **Every number labelled.** Charts list their sources by kind: Arches interview, Arches expert or public source.

## The workflow

Research Desk is for **consultants** writing proposals to **their own clients**. Arches is an expert network, so the tool drafts the consultant's proposal and then shows where expert calls would make it sharper.

1. **Intake (screen 1).** The consultant describes the client's request. The `client-request-intake` skill asks up to 5 questions, using quick web searches to make them sharper, and saves a brief.
2. **Proposal (screen 2).** Arches drafts the consultant's proposal to their client and lists the gaps in it.
3. **Expert calls (screen 3).** Arches proposes experts and calls to close those gaps, so the consultant can request them before sending.

## How the proposal works (screen 2)

**Draft my proposal** runs the `research-desk-proposal` skill (`.claude/skills/research-desk-proposal/SKILL.md`) through the Agent SDK. The skill has web search and fetch, plus an in-process `arches` MCP server with `get_intake_brief`.

The skill returns structured output (`lib/schemas/proposal.ts`):
- **6 sections:** background & market, client situation, key questions, initial hypotheses, approach & workplan, team & fees (SAMPLE). Each is tagged Public / Arches / Public + Arches / Gap / Your team.
- **A gaps list.** Each gap has what's missing, why it matters and who would know (a role, never a name). This list is the hand-off to screen 3.

The draft is written in the consultant's voice and never pitches Arches.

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

`/projects/<id>/experts` asks, gap by gap: **How do you want to close this gap?** It runs the `research-desk-expert-calls` skill.

**What the skill does for each gap in the proposal:**
- recommends a method: **AI interview** (preview), **B2B survey** or **expert call**, from `lib/offerings.ts`;
- drafts 2–4 questions from the hypotheses;
- defines who we will ask, and searches Crustdata for that profile. The request is `POST /person/search`, semantic, limit 50, search only.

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

## Design notes

- **One type scale** (page title, section title, subtitle, body, caption), with no decorative uppercase.
- **A steps bar** (Brief → Proposal → Close gaps) on every project screen.
- **Real tables** for tabular data.
- **Motion** marks creation, not decoration: screens rise in, draft sections appear in reading order, chart bars grow from the baseline and lines draw, table rows slide in, and switching gaps crossfades. Everything is off under `prefers-reduced-motion`.

## Where things go next

| Next step | Where |
|---|---|
| Replace demo data with real project data (Arches transcripts, screening answers, desk research) | `lib/data/projects.ts` → a database or API; keep the same tool interface |
| Keep one agent session per project (`resume`) so edits carry across screens | `lib/agent/chart-agent.ts` |
| Start research from a confirmed brief (01b onwards) | `app/projects/[projectId]/page.tsx`, a new `/api/research` route |
| Add sign-in so projects belong to a user and the greeting can use their name | `AppShell`, `ProjectStore` |
| Add the other screens: research brief, proposal sections 02c–02f | new routes beside `app/api/chart`, one schema each |
| Load the ES Toolkit skills for proposal and research steps | put skills in `.claude/skills/`, set `settingSources: ['project']`, allow `"Skill"` |

The chart box still runs on demo figures from the Figma file (`lib/data/projects.ts`, Vietnam E2W case); the intake screen uses no demo data.
