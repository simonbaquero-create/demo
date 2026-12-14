# Arches Research Desk

Next.js + Claude Agent SDK. Two screens are live:

- **Home and scoping (Figma 01 → 01a)**, at `/`: the consultant proposes a project in plain words; Arches asks at most two clarifying questions with clickable options, then starts, marking any gaps as assumptions.
- **Editable chart box (Figma 02a)**, at `/projects/vietnam-e2w/proposal`: the consultant writes what chart they want, the agent rebuilds it from the project's own labelled data, and the chat explains why that chart fits the slide.

## Run it

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # checks that invented numbers are caught
```

Node 18+ is required (the Agent SDK runs the bundled Claude Code binary on the server).

## How scoping knows when to stop

```
Home box / answers (components/HomeIntake.tsx)
  └─ POST /api/intake { messages, questionsAsked, forceStart }   app/api/intake/route.ts
       └─ runIntakeAgent(): query() with no tools, output = IntakeTurn   lib/agent/intake-agent.ts
            slots: decision · scope · focus · output (required) · timing · client_context
       └─ applyIntakeRules(): the server, not the model, decides      lib/intake-rules.ts
            start if all required slots are known, or 2 questions were asked,
            or the user clicked "Start with what you have"; gaps become "Assumed"
```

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
| Connect "Start research" to the research flow (01b onwards); today it opens the demo project | `components/HomeIntake.tsx`, a new `/api/research` route |
| Add the other screens: research brief, proposal sections 02c–02f | new routes beside `app/api/chart`, one schema each |
| Load the ES Toolkit skills for proposal and research steps | put skills in `.claude/skills/`, set `settingSources: ['project']`, allow `"Skill"` |

Demo figures come from the Figma demo (Vietnam E2W battery case) and are illustrative.
