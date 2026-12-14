import Link from "next/link";
import type { StoredProject } from "@/lib/store/projects";

type Step = { key: "brief" | "proposal" | "gaps"; label: string; href: string; state: "done" | "current" | "todo"; detail: string };

/** Where the consultant is in the workflow: brief → proposal → close gaps. Each step links. */
export function ProjectSteps({ project, current }: { project: StoredProject; current: Step["key"] }) {
  const choices = Object.values(project.expert_calls?.choices ?? {});
  const gaps = project.proposal?.current.gaps.length ?? 0;
  const steps: Step[] = [
    { key: "brief", label: "Brief", href: `/projects/${project.id}#brief`, state: "done", detail: "Confirmed" },
    {
      key: "proposal",
      label: "Proposal",
      href: `/projects/${project.id}`,
      state: project.proposal ? "done" : "todo",
      detail: project.proposal ? `${gaps} gap${gaps === 1 ? "" : "s"} open` : "Not drafted",
    },
    {
      key: "gaps",
      label: "Close gaps",
      href: `/projects/${project.id}/experts`,
      state: choices.length ? "done" : "todo",
      detail: choices.length ? `${choices.length} of ${gaps} decided` : project.expert_calls ? "Plan ready" : "Not planned",
    },
  ];
  return (
    <nav className="steps-bar" aria-label="Project steps">
      <ol>
        {steps.map((s, i) => {
          const isCurrent = s.key === current;
          const disabled = s.key === "gaps" && !project.proposal;
          const body = (
            <>
              <span className={`step-dot ${s.state}`}>{s.state === "done" && !isCurrent ? "✓" : i + 1}</span>
              <span className="step-text">
                <span className="step-label">{s.label}</span>
                <span className="step-detail">{s.detail}</span>
              </span>
            </>
          );
          return (
            <li key={s.key} className={isCurrent ? "is-current" : ""} aria-current={isCurrent ? "step" : undefined}>
              {disabled ? <span className="step-link is-disabled">{body}</span> : <Link className="step-link" href={s.href}>{body}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
