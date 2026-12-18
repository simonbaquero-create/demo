import Link from "next/link";
import { ApiKeys } from "@/components/ApiKeys";
import { projectStore } from "@/lib/store/projects";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

const STATUS: Record<string, string> = {
  intake_confirmed: "Brief confirmed",
  proposal_draft: "Proposal draft",
  expert_calls_proposed: "Expert insights planned",
  calls_requested: "Sent to Arches",
};

/** Top bar and project sidebar shared by every screen. The sidebar lists saved projects. */
export async function AppShell({ children, activeId }: { children: React.ReactNode; activeId?: string }) {
  const projects = await projectStore.list();
  return (
    <div className="app">
      <header className="topbar">
        <Link href="/" className="brand">Arches</Link>
        <span className="product">Research Desk</span>
        <ApiKeys />
      </header>
      <div className="shell">
        <nav className="sidebar">
          <Link href="/" className="new-research">+ New proposal</Link>
          <p className="meta">Projects</p>
          {projects.length === 0 ? <p className="meta empty">No projects yet</p> : null}
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} className={`project${activeId === p.id ? " active" : ""}`}>
              <span>{p.title}</span>
              <span className="meta">{fmtDate(p.created_at)} · {STATUS[p.status] ?? p.status}</span>
            </Link>
          ))}
        </nav>
        <main className="output">{children}</main>
      </div>
    </div>
  );
}
