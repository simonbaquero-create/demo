"use client";

import type { Path } from "@/lib/edits";
import { type Proposal, SECTION_ORDER } from "@/lib/schemas/proposal";
import { ExhibitEditor, SuggestedExhibits } from "./ExhibitEditor";
import { citationRegistry } from "@/lib/citations";
import { getIn, Num, RemoveBtn, RichText, RowTable, Select, Text, TextList, Tip, useEd, YesNo } from "./fields";

type Key = (typeof SECTION_ORDER)[number][0];

const blankExhibit = {
  kind: "bar" as const, title: "", unit: "", year: "", source: "", accessed: "", categories: [""], series: [{ name: "", values: [null] }],
  columns: [], rows: [], note: "",
};

export function tagClass(tag: string) {
  return `stag stag-${tag.toLowerCase().replace(/[^a-z]+/g, "-")}`;
}

/** What each source tag means: shown on hover and in the legend above the sections. */
export const TAG_MEANING: Record<string, string> = {
  Public: "Built from public sources: web, reports, filings, statistics.",
  Arches: "Built from Arches data (transcripts, past screening answers).",
  "Public + Arches": "Built from public sources and Arches data.",
  Gap: "Not enough evidence yet. See “Gaps to close” for what's missing.",
  "Your team": "Placeholder for your own team's input (marked SAMPLE).",
};

/** Read-only label: where this section's content comes from. Arches sets it; it updates on rework. */
export function SourceBadge({ tag }: { tag: string }) {
  return (
    <span className={tagClass(tag)} title={TAG_MEANING[tag] ?? ""}>
      Source: {tag}
    </span>
  );
}

function SectionHead({ k, label }: { k: Key; label: string }) {
  const { draft } = useEd();
  return (
    <header className="psec-head">
      <div className="psec-top">
        <h2 className="psec-num">{label}</h2>
        <SourceBadge tag={String(getIn(draft, [k, "tag"]))} />
      </div>
      <Text p={[k, "heading"]} className="psec-heading" single placeholder="Section heading" />
      <Text p={[k, "so_what"]} className="psec-sowhat" placeholder="So what: the conclusion, written to your reader" />
    </header>
  );
}

/** A brief, non-client-specific introduction: what the product is and the market facts that frame it. */
function Background() {
  return (
    <>
      <Text p={["background", "overview"]} className="bg-overview" placeholder="What the product is and how it's used" />
      <RowTable
        p={["background", "facts"]}
        cols={[
          { key: "topic", label: "Topic", kind: "text", width: "17%" },
          { key: "fact", label: "Key fact", kind: "text", width: "49%" },
          { key: "source", label: "Source", kind: "text", width: "21%" },
          { key: "accessed", label: "Accessed", kind: "text", width: "106px" },
        ]}
        blank={{ topic: "", fact: "", source: "", accessed: "" }}
        addLabel="Add fact"
      />
    </>
  );
}

const blankEstimate = {
  metric: "", definition: "", unit: "", low: 0, mid: 0, high: 0, independence: "high", divergence_note: "",
  most_sensitive_input: "", confidence: "Low", cannot_say: "",
  approaches: [
    { name: "top-down", method: "", inputs: "", buildable: true, low: null, high: null },
    { name: "bottom-up", method: "", inputs: "", buildable: true, low: null, high: null },
  ],
};

/** Estimates by triangulation for one question: definition, approaches, adopted range, limits. */
function Estimates({ q }: { q: number }) {
  const { draft, update, locked } = useEd();
  const base: Path = ["hypotheses", "questions", q, "estimates"];
  const list = (draft as Proposal).hypotheses.questions[q].estimates;
  const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 1 : 0 });
  return (
    <div className="ests">
      {list.map((e, i) => {
        const p: Path = [...base, i];
        const calc = e.approaches.filter((a) => a.buildable).length;
        return (
          <div key={i} className="est">
            <div className="est-line">
              <span className="hq-label">Estimate</span>
              <Text p={[...p, "metric"]} className="est-metric" single placeholder="What is estimated" />
              <span className="est-value">
                {fmt(e.low)}–{fmt(e.high)} {e.unit}
                <span className="muted"> (mid {fmt(e.mid)})</span>
              </span>
              <Tip
                className={`conf conf-${e.confidence.toLowerCase()}`}
                label={e.confidence}
                tip="How far to trust this range, given the quality of its inputs and whether the approaches agree. See How we got there."
              />
              {!locked && <RemoveBtn onClick={() => update(base, list.filter((_, j) => j !== i))} label="Remove estimate" />}
            </div>
            <Text p={[...p, "definition"]} className="est-def" placeholder="What exactly is counted: basis, year, scope" />
            {e.cannot_say && <p className="est-limit">{e.cannot_say}</p>}
            <details className="est-how">
              <summary>
                How we got there: {e.approaches.length} approach{e.approaches.length === 1 ? "" : "es"}, {calc} calculated
                {e.approaches.length - calc > 0 ? `, ${e.approaches.length - calc} missing inputs` : ""}
              </summary>
              <RowTable
                p={[...p, "approaches"]}
                cols={[
                  { key: "name", label: "Approach", kind: "text", width: "96px" },
                  { key: "method", label: "Calculation", kind: "rich", width: "34%" },
                  { key: "inputs", label: "Inputs and sources", kind: "rich", width: "28%" },
                  { key: "buildable", label: "Status", kind: "yesno", yes: "Calculated", no: "Missing inputs", width: "128px" },
                  { key: "low", label: "Low", kind: "num", width: "72px" },
                  { key: "high", label: "High", kind: "num", width: "72px" },
                ]}
                blank={{ name: "", method: "", inputs: "", buildable: true, low: null, high: null }}
                addLabel="Add approach"
              />
              <div className="est-range">
                <span>Adopted range</span>
                <Num p={[...p, "low"]} /> <span>–</span> <Num p={[...p, "high"]} />
                <span>mid</span> <Num p={[...p, "mid"]} />
                <Text p={[...p, "unit"]} single placeholder="unit" />
              </div>
              <div className="est-grid">
                <label>Approaches share inputs? <YesNo p={[...p, "independence"]} yes="No, independent" no="Yes, shared" values={["high", "low"]} /></label>
                <label>Most sensitive input <Text p={[...p, "most_sensitive_input"]} single /></label>
                <label>Why approaches differ <Text p={[...p, "divergence_note"]} placeholder="Needed if they differ by more than 1.5×" /></label>
                <label>What we can&apos;t say yet <Text p={[...p, "cannot_say"]} /></label>
              </div>
            </details>
          </div>
        );
      })}
      {!locked && (
        <button className="add-btn" onClick={() => update(base, [...list, structuredClone(blankEstimate)])}>
          + Add estimate
        </button>
      )}
    </div>
  );
}

const ISSUE_TYPE_MEANING: Record<string, string> = {
  numbers: "The answer is a quantity (size, share, growth). Evidence is sourced figures and estimates, so it usually gets a chart.",
  regulation: "The answer depends on rules (approvals, listing requirements, policy). Evidence is the official text.",
  judgement: "The answer is a view on motives or behaviour. Evidence is company releases and press; experts usually settle it.",
};

const blankQuestion = (n: number) => ({
  id: `Q${n}`, question: "", issue_type: "numbers", hypothesis: "", sub_questions: [], evidence: "", evidence_score: 0, confidence: "Low",
  exhibits: [], estimates: [], exhibit_suggestions: [], cannot_say: "", to_validate: "",
});

/**
 * The core of the proposal: MECE key questions, each leading to a hypothesis, the charts, tables and
 * estimates that support it, how confident we are, and what we still need to show.
 */
function Hypotheses() {
  const { draft, update, locked } = useEd();
  const qs = (draft as Proposal).hypotheses.questions;
  const { sources } = citationRegistry(draft as Proposal);
  return (
    <>
      <div className="mece">
        <span className="muted small">How the questions split the decision (MECE)</span>
        <Text p={["hypotheses", "mece_cut"]} single />
      </div>
      {qs.map((q, i) => {
        const p: Path = ["hypotheses", "questions", i];
        return (
          <article key={i} className="hq reveal" style={{ "--i": i } as React.CSSProperties} id={`hq-${q.id}`}>
            <header className="hq-head">
              <Text p={[...p, "id"]} className="hq-id" single />
              <Text p={[...p, "question"]} className="hq-question" placeholder="Key question" />
              {!locked && <RemoveBtn onClick={() => update(["hypotheses", "questions"], qs.filter((_, j) => j !== i))} label="Remove question" />}
            </header>

            <div className="hq-hyp">
              <span className="hq-label">Hypothesis</span>
              <Text p={[...p, "hypothesis"]} className="hq-hyp-text" placeholder="The answer we expect" />
              <div className="hq-meta">
                <Tip
                  className={`conf conf-${q.confidence.toLowerCase()}`}
                  label={`Confidence: ${q.confidence}`}
                  tip={`How far this answer can be relied on today. It follows the evidence score (${q.evidence_score}/5): 4–5 High, 3 Med, 1–2 Low. Change the score to change it.`}
                />
                <span className="hq-score">
                  <Tip label="Evidence" tip="Strength of the evidence behind this answer, 0 to 5: official or several independent sources score high, one indirect source scores low." />{" "}
                  <Num p={[...p, "evidence_score"]} onSet={(n) => { const v = Math.max(0, Math.min(5, Math.round(n))); update([...p, "evidence_score"], v); update([...p, "confidence"], v >= 4 ? "High" : v === 3 ? "Med" : "Low"); }} /> /5
                </span>
                <span className="hq-type">
                  <Tip label={`${q.issue_type[0].toUpperCase()}${q.issue_type.slice(1)} question`} tip={ISSUE_TYPE_MEANING[q.issue_type] ?? ""} />
                </span>
              </div>
              <RichText p={[...p, "evidence"]} className="hq-evidence" placeholder="What public data shows so far. Cite as [Source, year]" />
              <Estimates q={i} />
            </div>

            <div className="hq-exhibits">
              {q.exhibits.map((_, k) => (
                <ExhibitEditor key={k} p={[...p, "exhibits", k]} onRemove={() => update([...p, "exhibits"], q.exhibits.filter((__, j) => j !== k))} />
              ))}
              {!locked && (
                <button className="add-btn" onClick={() => update([...p, "exhibits"], [...q.exhibits, structuredClone(blankExhibit)])}>
                  + Add exhibit
                </button>
              )}
              <SuggestedExhibits q={i} />
            </div>

            <div className="hq-subs">
              <span className="hq-label">Sub-questions</span>
              {q.sub_questions.map((sq, k) => (
                <div key={k} className="sq">
                  <div className="sq-head">
                    <Text p={[...p, "sub_questions", k, "id"]} className="sq-id" single />
                    <Text p={[...p, "sub_questions", k, "text"]} className="sq-text" placeholder="Sub-question" />
                    {!locked && <RemoveBtn onClick={() => update([...p, "sub_questions"], q.sub_questions.filter((_, j) => j !== k))} label="Remove sub-question" />}
                  </div>
                  <label className="sq-criterion">
                    <span className="muted small">What would answer it</span>
                    <Text p={[...p, "sub_questions", k, "answer_criterion"]} placeholder="The evidence that settles it" />
                  </label>
                  <QuestionGaps q={q} subId={sq.id} />
                </div>
              ))}
              {!locked && (
                <button className="add-btn" onClick={() => update([...p, "sub_questions"], [...q.sub_questions, { id: `${q.id}.${q.sub_questions.length + 1}`, text: "", answer_criterion: "" }])}>
                  + Add sub-question
                </button>
              )}
            </div>

            <div className="hq-validate">
              <div>
                <span className="hq-label">What we can&apos;t say yet</span>
                <Text p={[...p, "cannot_say"]} placeholder="Limits of the current evidence" />
              </div>
              <div>
                <span className="hq-label">What we will show you</span>
                <Text p={[...p, "to_validate"]} placeholder="The data or insight that would validate this hypothesis" />
              </div>
            </div>

            <QuestionGaps q={q} />

          </article>
        );
      })}
      {!locked && (
        <button className="add-btn" onClick={() => update(["hypotheses", "questions"], [...qs, blankQuestion(qs.length + 1)])}>
          + Add question
        </button>
      )}
      {sources.length > 0 && (
        <details className="sources-list">
          <summary className="muted small">Sources cited ({sources.length})</summary>
          <ol>
            {sources.map((s, i) => <li key={i} value={i + 1}>{s}</li>)}
          </ol>
        </details>
      )}
    </>
  );
}

function Approach() {
  return (
    <>
      <p className="eyebrow">Source × question</p>
      <RowTable
        p={["approach", "matrix"]}
        cols={[
          { key: "q_id", label: "Question", kind: "text", width: "90px" },
          { key: "desk", label: "Desk", kind: "bool" },
          { key: "expert_calls", label: "Expert calls", kind: "bool" },
          { key: "survey", label: "Survey", kind: "bool" },
          { key: "site_visits", label: "Site visits", kind: "bool" },
        ]}
        blank={{ q_id: "", desk: true, expert_calls: false, survey: false, site_visits: false }}
      />
      <p className="eyebrow">Phases</p>
      <TextList p={["approach", "phases"]} addLabel="Add phase" />
      <p className="eyebrow">Schedule</p>
      <RowTable
        p={["approach", "schedule"]}
        cols={[
          { key: "week", label: "Week", kind: "text", width: "130px" },
          { key: "activities", label: "Activities", kind: "text" },
          { key: "milestone", label: "Milestone", kind: "text", width: "130px" },
        ]}
        blank={{ week: "", activities: "", milestone: "" }}
        addLabel="Add week"
      />
      <div className="inline-field">
        <span>Expert calls in total</span> <Num p={["approach", "expert_calls_total"]} />
      </div>
      <div className="confirm-box">
        <p className="eyebrow">To confirm with you</p>
        <TextList p={["approach", "to_confirm"]} />
      </div>
    </>
  );
}

function TeamFees() {
  const { draft, update } = useEd();
  const tf = (draft as Proposal).team_fees;
  // Keep amount = quantity × unit price, and the total = sum, as the user types.
  const onFeeCell = (row: number, key: string, n: unknown) => {
    if (key !== "quantity" && key !== "unit_price" && key !== "amount") return false;
    const fees = tf.fees.map((f, i) => {
      if (i !== row) return f;
      const next = { ...f, [key]: n as number };
      if (key !== "amount") next.amount = Math.round(next.quantity * next.unit_price * 100) / 100;
      return next;
    });
    update(["team_fees"], { ...tf, fees, total: fees.reduce((s, f) => s + (f.amount || 0), 0) });
    return true;
  };
  return (
    <>
      <p className="sample-banner">Sample: placeholder team and fees. Replace with your own before sending.</p>
      <p className="eyebrow">Team</p>
      <RowTable
        p={["team_fees", "team"]}
        cols={[
          { key: "role", label: "Role", kind: "text", width: "200px" },
          { key: "description", label: "Responsibilities", kind: "text" },
        ]}
        blank={{ role: "", description: "" }}
        addLabel="Add role"
      />
      <p className="eyebrow">Fees</p>
      <div className="inline-field">
        <span>Currency</span> <Text p={["team_fees", "currency"]} single />
      </div>
      <RowTable
        p={["team_fees", "fees"]}
        cols={[
          { key: "item", label: "Item", kind: "text" },
          { key: "kind", label: "Counts as", kind: "select", options: ["expert_calls", "other"], labels: { expert_calls: "Expert calls", other: "Other item" }, tip: "Expert calls are added up and must match the number of calls in Scope of work.", width: "120px" },
          { key: "description", label: "Description", kind: "text" },
          { key: "quantity", label: "Qty", kind: "num", width: "80px" },
          { key: "unit_price", label: "Unit price", kind: "num", width: "110px" },
          { key: "amount", label: "Amount", kind: "num", width: "120px" },
        ]}
        blank={{ item: "", kind: "other", description: "", quantity: 1, unit_price: 0, amount: 0 }}
        addLabel="Add fee line"
        onCell={onFeeCell}
      />
      <div className="inline-field total">
        <span>Total</span> <Num p={["team_fees", "total"]} /> <span className="muted">{tf.currency}</span>
      </div>
      <p className="eyebrow">Conditions</p>
      <TextList p={["team_fees", "conditions"]} addLabel="Add condition" />
    </>
  );
}

/** Section 2: the storyline. Situation, complication, the decision, then the dilemmas the key questions will settle. */
function Challenge() {
  const { draft, update, locked } = useEd();
  const pr = draft as Proposal;
  const cs = pr.client_situation;
  const qids = pr.hypotheses.questions.map((q) => q.id);
  const setDilemmas = (next: typeof cs.dilemmas) => update(["client_situation", "dilemmas"], next);
  return (
    <div className="understanding">
      <div className="story">
        <div className="story-step">
          <span className="story-label">Where you stand</span>
          <Text p={["client_situation", "situation"]} placeholder="Where you stand today, in two or three sentences" />
        </div>
        <div className="story-step">
          <span className="story-label">What is changing</span>
          <Text p={["client_situation", "complication"]} placeholder="What has changed or is in tension, so the decision cannot wait" />
        </div>
        <div className="story-decision">
          <span className="story-label">The decision ahead of you</span>
          <Text p={["client_situation", "decision"]} className="story-decision-text" placeholder="The decision, in one sentence" />
        </div>

        <h4 className="sub-title">Dilemmas to settle first</h4>
        <ol className="dilemmas">
          {cs.dilemmas.map((d, i) => (
            <li key={i} className="dilemma">
              <span className="dilemma-id">{d.id || `D${i + 1}`}</span>
              <div className="dilemma-body">
                <Text p={["client_situation", "dilemmas", i, "title"]} className="dilemma-title" placeholder="The choice and its two pulls, in one sentence" />
                <div className="dilemma-stake">
                  <span className="hq-label">At stake</span>
                  <Text p={["client_situation", "dilemmas", i, "stake"]} placeholder="What it costs you if this is decided without evidence" />
                </div>
                <div className="dilemma-tested">
                  <span className="hq-label">Settled by</span>
                  {qids.map((id) => {
                    const on = d.tested_in.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`chip choice${on ? " is-picked" : ""}`}
                        aria-pressed={on}
                        disabled={locked}
                        onClick={() => update(["client_situation", "dilemmas", i, "tested_in"], on ? d.tested_in.filter((x) => x !== id) : [...d.tested_in, id])}
                      >
                        {id}
                      </button>
                    );
                  })}
                  {d.tested_in.map((id) => (
                    <a key={id} className="dilemma-link" href={`#hq-${id}`}>See {id}</a>
                  ))}
                </div>
              </div>
              {!locked && <RemoveBtn onClick={() => setDilemmas(cs.dilemmas.filter((_, j) => j !== i))} label="Remove dilemma" />}
            </li>
          ))}
        </ol>
        {!locked && cs.dilemmas.length < 4 && (
          <button type="button" className="add-btn" onClick={() => setDilemmas([...cs.dilemmas, { id: `D${cs.dilemmas.length + 1}`, title: "", stake: "", tested_in: [] }])}>
            + Add dilemma
          </button>
        )}
      </div>
      <aside className="why-us">
        <h4 className="sub-title">Why us</h4>
        <p className="muted small">Replace the sample points with your firm&apos;s own, or clear them.</p>
        <TextList p={["client_situation", "why_us"]} addLabel="Add point" />
      </aside>
    </div>
  );
}

const BODIES: Record<Key, () => React.ReactNode> = {
  background: Background,
  client_situation: Challenge,
  hypotheses: Hypotheses,
  approach: Approach,
  team_fees: TeamFees,
};

const RELEVANCE_LABELS = { High: "High relevance", Med: "Medium relevance", Low: "Low relevance" };
const RELEVANCE_TIP = "How much your client's decision depends on closing this gap. High-relevance gaps are proposed first.";
const ONLINE_LABELS = { none: "No public data", thin: "Thin public data", some: "Some public data" };
const ONLINE_TIP = "How much usable public data exists on this today. Little or none means experts are the way to close it.";

/** One gap, edited where it belongs: what is missing, why it matters, who would know, and how it ranks. */
function GapItem({ i }: { i: number }) {
  const { draft, update, locked } = useEd();
  const gaps = (draft as Proposal).gaps;
  const p: Path = ["gaps", i];
  return (
    <div className="gap-item">
      <div className="gap-main">
        <span className="gap-mark">Gap to close</span>
        <Text p={[...p, "gap"]} className="gap-text" placeholder="What's missing" />
        {!locked && <RemoveBtn onClick={() => update(["gaps"], gaps.filter((_, j) => j !== i))} label="Remove gap" />}
      </div>
      <div className="gap-detail">
        <label><span className="muted small">Why it matters</span><Text p={[...p, "why_it_matters"]} placeholder="What we can't say until it is closed" /></label>
        <label><span className="muted small">Who would know</span><Text p={[...p, "who_could_answer"]} placeholder="A role and industry, not a person" /></label>
      </div>
      <div className="gap-chips">
        <Select p={[...p, "relevance"]} options={["High", "Med", "Low"]} labels={RELEVANCE_LABELS} tip={RELEVANCE_TIP} />
        <Select p={[...p, "online_data"]} options={["none", "thin", "some"]} labels={ONLINE_LABELS} tip={ONLINE_TIP} />
      </div>
    </div>
  );
}

/**
 * The gaps for one question (or one of its sub-questions), shown next to the evidence they relate to.
 * Without subId: the question's own gaps, including any that name a sub-question that no longer exists.
 */
function QuestionGaps({ q, subId }: { q: Proposal["hypotheses"]["questions"][number]; subId?: string }) {
  const { draft, update, locked } = useEd();
  const gaps = (draft as Proposal).gaps;
  const subIds = new Set(q.sub_questions.map((s) => s.id));
  const mine = gaps
    .map((g, i) => ({ g, i }))
    .filter(({ g }) => g.q_id === q.id && (subId === undefined ? !g.sub_id || !subIds.has(g.sub_id) : g.sub_id === subId));
  const add = () =>
    update(["gaps"], [...gaps, { section: "hypotheses" as const, q_id: q.id, sub_id: subId ?? "", gap: "", why_it_matters: "", who_could_answer: "", relevance: "Med" as const, online_data: "thin" as const }]);
  if (!mine.length && locked) return null;
  return (
    <div className={`hq-gaps ${subId === undefined ? "is-question" : "is-sub"}`}>
      {subId === undefined && <span className="hq-label">Gaps to close for this question ({mine.length})</span>}
      {mine.map(({ i }) => <GapItem key={i} i={i} />)}
      {!locked && <button className="add-btn" onClick={add}>+ Add gap{subId === undefined ? "" : " for this sub-question"}</button>}
    </div>
  );
}

/** Overview of every gap at a glance, linking to where each one is edited. Gaps that fit no question are edited here. */
export function GapsList() {
  const { draft, locked } = useEd();
  const proposal = draft as Proposal;
  const gaps = proposal.gaps;
  const ids = new Set(proposal.hypotheses.questions.map((q) => q.id));
  const loose = gaps.map((g, i) => ({ g, i })).filter(({ g }) => !ids.has(g.q_id));
  const rel = (r: string) => r.toLowerCase();
  return (
    <section id="sec-gaps" className="psec gaps reveal" style={{ "--i": 6 } as React.CSSProperties}>
      <header className="psec-head">
        <div className="psec-top">
          <h2 className="psec-num">Gaps to close before you send</h2>
          <span className="stag stag-gap">{gaps.length} open</span>
        </div>
        <p className="gaps-copy">
          Each gap is edited next to the question it belongs to. Here they are ranked: gaps your client&apos;s decision depends on most, with the
          least data online, come first. The next step checks each one again online and proposes how to close it.
        </p>
      </header>
      <ol className="gap-overview">
        {gaps.map((g, i) => (
          <li key={i} className={`go go-${rel(g.relevance)}`}>
            {ids.has(g.q_id) ? <a href={`#hq-${g.q_id}`} className="go-q">{g.sub_id || g.q_id}</a> : <span className="go-q">·</span>}
            <span className="go-text">{g.gap || "Untitled gap"}</span>
            <span className="go-rel">{RELEVANCE_LABELS[g.relevance]}</span>
          </li>
        ))}
      </ol>
      {loose.length > 0 && (
        <div className="hq-gaps">
          <span className="hq-label">Gaps that don&apos;t belong to one question</span>
          {loose.map(({ i }) => <GapItem key={i} i={i} />)}
        </div>
      )}
      {!locked && <AddLooseGap />}
    </section>
  );
}

function AddLooseGap() {
  const { draft, update } = useEd();
  const gaps = (draft as Proposal).gaps;
  return (
    <button className="add-btn" onClick={() => update(["gaps"], [...gaps, { section: "hypotheses" as const, q_id: "", sub_id: "", gap: "", why_it_matters: "", who_could_answer: "", relevance: "Med" as const, online_data: "thin" as const }])}>
      + Add a gap that fits no single question
    </button>
  );
}

/** The storyline: 4-7 lines that read as the executive summary. */
export function ExecutiveSummary() {
  return (
    <section id="sec-summary" className="psec summary reveal" style={{ "--i": 0 } as React.CSSProperties}>
      <p className="tag-legend">
        Each section is labelled with its source:{" "}
        {Object.keys(TAG_MEANING).map((t) => (
          <span key={t} className={tagClass(t)} title={TAG_MEANING[t]}>{t}</span>
        ))}
        <span className="muted"> Hover a label for what it means.</span>
      </p>
      <div className="psec-top">
        <h2 className="psec-num">Executive summary</h2>
      </div>
      <p className="gaps-copy">The story in order: question, answer, evidence, implication. The section headlines below should read the same way.</p>
      <TextList p={["executive_summary"]} addLabel="Add line" />
    </section>
  );
}

export function ProposalSections() {
  const { draft } = useEd();
  return (
    <>
      {SECTION_ORDER.map(([k, label], i) => {
        const Body = BODIES[k];
        return (
          <section key={k} id={`sec-${k}`} style={{ "--i": i + 1 } as React.CSSProperties} className={`psec reveal ${String(getIn(draft, [k, "tag"])) === "Gap" ? "is-gap" : ""}`}>
            <SectionHead k={k} label={label} />
            <Body />
          </section>
        );
      })}
    </>
  );
}
