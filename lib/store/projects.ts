import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CheckResult } from "../proposal-checks";
import type { IntakeResponse } from "../schemas/intake";
import type { GapCheck } from "../agent/gap-check-agent";
import type { ExpertCallsPlan, GapChoice } from "../schemas/expert-calls";
import { Proposal as ProposalSchema, type Proposal } from "../schemas/proposal";

export type ProjectStatus = "intake_confirmed" | "proposal_draft" | "expert_calls_proposed" | "calls_requested";

export interface ProposalState {
  /** The model's latest output. User edits are measured against this. */
  model_version: Proposal;
  /** What the user sees and edits. Equals model_version until they edit. */
  current: Proposal;
  checks: CheckResult;
  generated_at: string;
  edited_at: string | null;
  history: { at: string; kind: "generated" | "reworked" | "answered" | "edited"; edits?: number }[];
}

export interface Candidate {
  crustdata_id: string; // server-side only; used by Arches to recruit
  segment_query: string;
  title: string;
  company: string;
  location: string;
  current_since: string | null;
  fit: string | null;
  history?: { title: string; company: string; period: string; current: boolean }[];
}

export interface ExpertCallsState {
  model_version: ExpertCallsPlan;
  current: ExpertCallsPlan;
  checks: CheckResult;
  /** Every profile the searches returned in the latest run, by ref. Never sent to the browser. */
  candidates: Record<string, Candidate>;
  generated_at: string;
  edited_at: string | null;
  history: { at: string; kind: "generated" | "reworked" | "answered" | "edited"; edits?: number }[];
  /** The consultant's decision per gap, keyed by gap number. */
  choices: Record<string, GapChoice>;
  /** One-click feedback on experts: "more" = more like this, "less" = not relevant. Feeds the next search. */
  feedback?: Record<string, "more" | "less">;
  /** Independent web re-check of each gap (index = gap number - 1), run when planning starts. */
  gap_checks?: (GapCheck | null)[];
}

export type PublicExpertCalls = Omit<ExpertCallsState, "candidates">;

/** What the browser may see: everything except the candidates' Crustdata ids. */
export function publicExpertCalls(s: ExpertCallsState): PublicExpertCalls {
  const { candidates: _c, ...rest } = s;
  return rest;
}

export interface StoredProject {
  id: string;
  title: string;
  status: ProjectStatus;
  language: string;
  created_at: string;
  brief: NonNullable<IntakeResponse["brief"]>;
  intake_transcript: { role: "user" | "arches"; text: string }[];
  proposal?: ProposalState;
  expert_calls?: ExpertCallsState;
}

export interface ProjectSummary {
  id: string;
  title: string;
  status: ProjectStatus;
  created_at: string;
}

/** Storage boundary for projects. Swap FileProjectStore for a database without touching routes or screens. */
export interface ProjectStore {
  create(p: Omit<StoredProject, "id" | "created_at">): Promise<StoredProject>;
  get(id: string): Promise<StoredProject | null>;
  update(id: string, patch: Partial<Omit<StoredProject, "id" | "created_at">>): Promise<StoredProject>;
  list(): Promise<ProjectSummary[]>;
}

/** One JSON file per project under DATA_DIR (default .data/projects). Fine for one server; use a database for more. */
class FileProjectStore implements ProjectStore {
  constructor(private dir: string) {}

  private file(id: string) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error("Invalid project id");
    return path.join(this.dir, `${id}.json`);
  }

  private async write(p: StoredProject) {
    await mkdir(this.dir, { recursive: true });
    const tmp = `${this.file(p.id)}.tmp`;
    await writeFile(tmp, JSON.stringify(p, null, 2), "utf8");
    await rename(tmp, this.file(p.id)); // atomic replace
  }

  async create(p: Omit<StoredProject, "id" | "created_at">): Promise<StoredProject> {
    const project: StoredProject = { ...p, id: randomUUID(), created_at: new Date().toISOString() };
    await this.write(project);
    return project;
  }

  async get(id: string): Promise<StoredProject | null> {
    let p: StoredProject & { legacy_proposal?: unknown };
    try {
      p = JSON.parse(await readFile(this.file(id), "utf8"));
    } catch (e) {
      console.error(`[store] project ${id} not readable at ${this.file(id)}: ${e instanceof Error ? e.message : e}`);
      return null;
    }
    // Drafts saved in an older proposal format are set aside (kept in the file as legacy_proposal),
    // so the screen offers a fresh draft from the same brief instead of breaking.
    if (p.proposal) {
      const cur = ProposalSchema.safeParse(p.proposal.current);
      const rawStory = (p.proposal.current as { client_situation?: { dilemmas?: unknown } }).client_situation;
      // A draft from before "Your challenge" became a storyline has no dilemmas: offer a fresh one too.
      if (!cur.success || !Array.isArray(rawStory?.dilemmas)) {
        p = { ...p, legacy_proposal: p.proposal, proposal: undefined, expert_calls: undefined, status: "intake_confirmed" };
        await this.write(p);
      } else {
        // Fill in fields added since the draft was saved (new fields all have defaults).
        const base = ProposalSchema.safeParse(p.proposal.model_version);
        p = { ...p, proposal: { ...p.proposal, current: cur.data, model_version: base.success ? base.data : cur.data } };
      }
    }
    return p;
  }

  async update(id: string, patch: Partial<Omit<StoredProject, "id" | "created_at">>): Promise<StoredProject> {
    const cur = await this.get(id);
    if (!cur) throw new Error("Project not found");
    const next = { ...cur, ...patch };
    await this.write(next);
    return next;
  }

  async list(): Promise<ProjectSummary[]> {
    let names: string[];
    try {
      names = (await readdir(this.dir)).filter((n) => n.endsWith(".json"));
    } catch {
      return [];
    }
    const projects = await Promise.all(names.map((n) => this.get(n.replace(/\.json$/, ""))));
    return projects
      .filter((p): p is StoredProject => p !== null)
      .map(({ id, title, status, created_at }) => ({ id, title, status, created_at }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
}

export const projectStore: ProjectStore = new FileProjectStore(
  process.env.DATA_DIR ? path.join(process.env.DATA_DIR, "projects") : path.join(process.cwd(), ".data", "projects"),
);
