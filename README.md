# Arches Research Desk

Next.js + Claude Agent SDK. Two screens are live:

- **Home and intake (Figma 01 → 01a)**, at `/`: the client proposes a project in their own words. The `client-request-intake` skill asks up to 5 follow-up questions (using quick web searches to make them precise), plays back a summary to confirm, and the confirmed brief is saved as a project (`/projects/<id>`).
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
