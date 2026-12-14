import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { IntakeResponse } from "../schemas/intake";

export type ProjectStatus = "intake_confirmed";

export interface StoredProject {
  id: string;
  title: string;
  status: ProjectStatus;
  language: string;
  created_at: string;
  brief: NonNullable<IntakeResponse["brief"]>;
  intake_transcript: { role: "user" | "arches"; text: string }[];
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
  list(): Promise<ProjectSummary[]>;
}

/** One JSON file per project under DATA_DIR (default .data/projects). Fine for one server; use a database for more. */
class FileProjectStore implements ProjectStore {
  constructor(private dir: string) {}

  private file(id: string) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error("Invalid project id");
    return path.join(this.dir, `${id}.json`);
  }

  async create(p: Omit<StoredProject, "id" | "created_at">): Promise<StoredProject> {
    await mkdir(this.dir, { recursive: true });
    const project: StoredProject = { ...p, id: randomUUID(), created_at: new Date().toISOString() };
    await writeFile(this.file(project.id), JSON.stringify(project, null, 2), "utf8");
    return project;
  }

  async get(id: string): Promise<StoredProject | null> {
    try {
      return JSON.parse(await readFile(this.file(id), "utf8")) as StoredProject;
    } catch {
      return null;
    }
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
