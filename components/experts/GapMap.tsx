"use client";

import type { ExpertCallsPlan, GapChoice } from "@/lib/schemas/expert-calls";
import { TextList } from "../proposal/fields";
import { WorkHistory } from "./WorkHistory";

type Gap = { gap: string };

const SLOT = 48; // height of one gap row (chip 40 + gap 8)
const LINK_W = 64; // width of the connector column

type Profile = ExpertCallsPlan["profiles"][number] & { idx: number };

/** Profiles from the plan, or (for older plans) grouped by each gap's target profile. */
function profilesOf(plan: ExpertCallsPlan): Profile[] {
  if (plan.profiles?.length) return plan.profiles.map((p, idx) => ({ ...p, idx }));
  const by = new Map<string, Profile>();
  for (const g of plan.gap_plans) {
    const key = g.target_profile.trim() || "Expert to recruit";
    const p: Profile = by.get(key) ?? { label: key, gap_ids: [] as number[], expert_refs: [] as string[], matches_found: 0, custom_recruit: false, why: "", screening_questions: [], idx: -1 };
    p.gap_ids.push(g.gap_id);
    p.expert_refs = [...new Set([...p.expert_refs, ...g.expert_refs])];
    p.matches_found = Math.max(p.matches_found, g.matches_found);
    p.custom_recruit = p.expert_refs.length === 0;
    by.set(key, p);
  }
  return [...by.values()];
}

/**
 * "Who can close your gaps": each expert profile with the gaps it can close tied to it.
 * Lines draw in, then the gaps settle in one by one, profile by profile.
 */
export function GapMap({
  plan,
  gaps,
  choices,
  onJump,
  feedback,
  onFeedback,
  onSearchAgain,
  busy,
}: {
  plan: ExpertCallsPlan;
  gaps: Gap[];
  choices: Record<string, GapChoice>;
  onJump: (gapId: number) => void;
  feedback: Record<string, "more" | "less">;
  onFeedback: (ref: string, v: "more" | "less" | null) => void;
  onSearchAgain: () => void;
  busy: boolean;
}) {
  const nFeedback = Object.keys(feedback).length;
  const profiles = profilesOf(plan).slice().sort((a, b) => Number(a.custom_recruit) - Number(b.custom_recruit) || b.gap_ids.length - a.gap_ids.length);
  const byRef = new Map(plan.experts.map((e) => [e.ref, e]));
  const multi = plan.experts.filter((e) => e.gap_ids.length > 0).slice().sort((a, b) => b.gap_ids.length - a.gap_ids.length);
  const toRecruit = profiles.filter((p) => p.custom_recruit);
  const covered = new Set(profiles.flatMap((p) => p.gap_ids));
  let delay = 0;

  return (
    <section className="gm" aria-labelledby="gm-title">
      <header className="gm-head">
        <h2 id="gm-title" className="section-title">Who can close your gaps</h2>
        <p className="muted small">
          {profiles.length} expert profile{profiles.length === 1 ? "" : "s"} cover {covered.size} of {gaps.length} gaps. Click a gap to decide how to close it.
        </p>
      </header>

      <ol className="gm-rows">
        {profiles.map((p, pi) => {
          const n = Math.max(p.gap_ids.length, 1);
          const h = Math.max(n * SLOT, 96);
          const mid = h / 2;
          const rowDelay = delay;
          delay += 160 + n * 90;
          return (
            <li key={pi} className={`gm-row ${p.custom_recruit ? "is-recruit" : ""}`} style={{ minHeight: h }}>
              <div className="gm-profile" style={{ animationDelay: `${rowDelay}ms` }}>
                <span className="gm-profile-label">{p.label}</span>
                {p.why && <span className="gm-profile-why">{p.why}</span>}
                <span className="gm-profile-meta">
                  {p.custom_recruit ? (
                    <span className="gm-flag">Custom recruitment needed</span>
                  ) : (
                    <>
                      <strong>{p.expert_refs.length}</strong> hand-picked
                      {p.matches_found > 0 && <> · {p.matches_found.toLocaleString("en-US")} matches</>}
                    </>
                  )}
                  <span className="gm-count">closes {p.gap_ids.length} gap{p.gap_ids.length === 1 ? "" : "s"}</span>
                </span>
                {p.idx >= 0 && (
                  <details className="gm-screen">
                    <summary>Screening questions ({p.screening_questions.length})</summary>
                    <TextList p={["profiles", p.idx, "screening_questions"]} addLabel="Add screening question" />
                  </details>
                )}
              </div>
              <svg className="gm-links" width={LINK_W} height={h} viewBox={`0 0 ${LINK_W} ${h}`} aria-hidden="true">
                {p.gap_ids.map((g, i) => {
                  const y = i * SLOT + 20 + (h - n * SLOT) / 2;
                  return (
                    <path
                      key={g}
                      d={`M0 ${mid} C ${LINK_W * 0.55} ${mid}, ${LINK_W * 0.45} ${y}, ${LINK_W} ${y}`}
                      pathLength={1}
                      className="gm-link"
                      style={{ animationDelay: `${rowDelay + 120 + i * 90}ms` }}
                    />
                  );
                })}
              </svg>
              <ul className="gm-gaps" style={{ paddingTop: (h - n * SLOT) / 2 }}>
                {p.gap_ids.map((g, i) => {
                  const c = choices[String(g)];
                  return (
                    <li key={g} style={{ animationDelay: `${rowDelay + 260 + i * 90}ms` }}>
                      <button type="button" className={`gm-gap ${c ? `st-${c.status}` : ""}`} onClick={() => onJump(g)} title={gaps[g - 1]?.gap}>
                        <span className="gm-gap-n">Gap {g}</span>
                        <span className="gm-gap-text">{gaps[g - 1]?.gap ?? "Gap"}</span>
                        {c && <span className="gm-gap-st">{c.status === "sent" ? "Sent" : "In workplan"}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>

      {multi.length > 0 && (
        <div className="gm-experts">
          <h3 className="sub-title">Experts who can answer several gaps</h3>
          <div className="gm-expert gm-expert-head" aria-hidden="true">
            <span>Expert</span>
            <span>Work history (relevant roles highlighted)</span>
            <span>Gaps</span>
            <span>Feedback</span>
          </div>
          <ul>
            {multi.map((e, i) => (
              <li key={e.ref} className="gm-expert reveal" style={{ "--i": i } as React.CSSProperties}>
                <span className="gm-expert-main">
                  <span className="gm-expert-title">{e.title}</span>
                  <span className="muted small">
                    {e.company} · {e.location} · {e.fit} fit
                  </span>
                  <span className="small">{e.why_relevant}</span>
                </span>
                <WorkHistory roles={e.work_history ?? []} highlights={e.highlights ?? []} />
                <span className="gm-expert-gaps">
                  {e.gap_ids.map((g) => (
                    <button key={g} type="button" className="gm-mini" onClick={() => onJump(g)} title={gaps[g - 1]?.gap}>
                      Gap {g}
                    </button>
                  ))}
                </span>
                <span className="gm-side">
                  <span className={`gm-cover ${e.gap_ids.length > 1 ? "is-multi" : ""}`}>{e.gap_ids.length} gap{e.gap_ids.length === 1 ? "" : "s"}</span>
                  <span className="gm-fb" role="group" aria-label="Feedback on this expert">
                    <button type="button" className={`fb ${feedback[e.ref] === "more" ? "is-on more" : ""}`} aria-pressed={feedback[e.ref] === "more"} disabled={busy} onClick={() => onFeedback(e.ref, feedback[e.ref] === "more" ? null : "more")}>
                      More like this
                    </button>
                    <button type="button" className={`fb ${feedback[e.ref] === "less" ? "is-on less" : ""}`} aria-pressed={feedback[e.ref] === "less"} disabled={busy} onClick={() => onFeedback(e.ref, feedback[e.ref] === "less" ? null : "less")}>
                      Not relevant
                    </button>
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {nFeedback > 0 && (
            <div className="gm-fb-bar">
              <span>{nFeedback} expert{nFeedback === 1 ? "" : "s"} marked. Arches searches again with your feedback.</span>
              <button type="button" className="btn btn-accent" disabled={busy} onClick={onSearchAgain}>
                {busy ? "Searching…" : "Search again with my feedback"}
              </button>
            </div>
          )}
        </div>
      )}

      {(toRecruit.length > 0 || plan.uncovered_gaps.length > 0) && (
        <div className="gm-recruit">
          <h3 className="sub-title">Still missing: custom recruitment</h3>
          <p className="muted small">No good matches in the expert search yet. Arches recruits these expert types for you.</p>
          <ul>
            {toRecruit.map((p) => (
              <li key={p.label}>
                <strong>{p.label}</strong> <span className="muted">for gap{p.gap_ids.length === 1 ? "" : "s"} {p.gap_ids.join(", ")}</span>
              </li>
            ))}
            {plan.uncovered_gaps.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </div>
      )}
      {byRef.size === 0 && toRecruit.length === 0 && <p className="hint">Expert search isn&apos;t connected, so profiles show without hand-picked experts.</p>}
    </section>
  );
}
