"use client";

import type { Path } from "@/lib/edits";
import { type Proposal, SECTION_ORDER } from "@/lib/schemas/proposal";
import { ExhibitEditor, SuggestedExhibits } from "./ExhibitEditor";
import { getIn, Num, RemoveBtn, RowTable, Select, Text, TextList, useEd } from "./fields";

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
      <Text p={[k, "so_what"]} className="psec-sowhat" placeholder="So what: the conclusion for the client" />
    </header>
  );
}

function Background() {
  const { draft, update, locked } = useEd();
  const exhibits = (draft as Proposal).background.exhibits;
  return (
    <>
      <p className="eyebrow">MECE cut</p>
      <Text p={["background", "mece_cut"]} single />
      <p className="eyebrow">Exhibits</p>
      {exhibits.map((_, i) => (
        <ExhibitEditor key={i} p={["background", "exhibits", i]} onRemove={() => update(["background", "exhibits"], exhibits.filter((__, j) => j !== i))} />
      ))}
      {!locked && (
        <button className="add-btn" onClick={() => update(["background", "exhibits"], [...exhibits, structuredClone(blankExhibit)])}>
          + Add exhibit
        </button>
      )}
      <SuggestedExhibits />
      <p className="eyebrow">Estimates (triangulated)</p>
      <Estimates />
      <div className="confirm-box">
        <p className="eyebrow">To confirm with experts</p>
        <TextList p={["background", "to_confirm_with_experts"]} />
      </div>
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

/** Market-size estimates by triangulation: definition, approaches, adopted range, limits. */
function Estimates() {
  const { draft, update, locked } = useEd();
  const list = (draft as Proposal).background.estimates;
  return (
    <>
      {list.map((e, i) => {
        const p: Path = ["background", "estimates", i];
        return (
          <div key={i} className="estimate">
            <div className="exhibit-head">
              <Text p={[...p, "metric"]} className="exhibit-title" single placeholder="Metric" />
              <Select p={[...p, "confidence"]} options={["High", "Med", "Low"]} />
              {!locked && <RemoveBtn onClick={() => update(["background", "estimates"], list.filter((_, j) => j !== i))} label="Remove estimate" />}
            </div>
            <div className="est-range">
              <span>Adopted range</span>
              <Num p={[...p, "low"]} /> <span>–</span> <Num p={[...p, "high"]} />
              <span>mid</span> <Num p={[...p, "mid"]} />
              <Text p={[...p, "unit"]} single placeholder="unit" />
            </div>
            <label className="est-field">Definition <Text p={[...p, "definition"]} placeholder="Basis, year, scope, in / out" /></label>
            <RowTable
              p={[...p, "approaches"]}
              cols={[
                { key: "name", label: "Approach", kind: "text", width: "13%" },
                { key: "method", label: "Calculation", kind: "text", width: "40%" },
                { key: "inputs", label: "Inputs and sources", kind: "text", width: "27%" },
                { key: "buildable", label: "Built", kind: "bool", width: "48px" },
                { key: "low", label: "Low", kind: "num", width: "72px" },
                { key: "high", label: "High", kind: "num", width: "72px" },
              ]}
              blank={{ name: "", method: "", inputs: "", buildable: true, low: null, high: null }}
              addLabel="Add approach"
            />
            <div className="est-grid">
              <label>Independence <Select p={[...p, "independence"]} options={["high", "low"]} /></label>
              <label>Most sensitive input <Text p={[...p, "most_sensitive_input"]} single /></label>
              <label>Why approaches differ <Text p={[...p, "divergence_note"]} placeholder="Required if they diverge by more than 1.5×" /></label>
              <label>What we can&apos;t say yet <Text p={[...p, "cannot_say"]} /></label>
            </div>
          </div>
        );
      })}
      {!locked && (
        <button className="add-btn" onClick={() => update(["background", "estimates"], [...list, structuredClone(blankEstimate)])}>
          + Add estimate
        </button>
      )}
    </>
  );
}

function KeyQuestions() {
  const { draft, update, locked } = useEd();
  const qs = (draft as Proposal).key_questions.questions;
  return (
    <div className="qtree">
      {qs.map((_, i) => (
        <div key={i} className="qnode">
          <div className="qrow">
            <Text p={["key_questions", "questions", i, "id"]} className="qid" single />
            <Text p={["key_questions", "questions", i, "text"]} className="qtext" />
            {!locked && <RemoveBtn onClick={() => update(["key_questions", "questions"], qs.filter((__, j) => j !== i))} label="Remove question" />}
          </div>
          <RowTable
            p={["key_questions", "questions", i, "sub_questions"]}
            cols={[
              { key: "id", label: "ID", kind: "text", width: "52px" },
              { key: "text", label: "Sub-question", kind: "text", width: "34%" },
              { key: "issue_type", label: "Type", kind: "select", options: ["numbers", "regulation", "judgement"], width: "104px" },
              { key: "answer_criterion", label: "What would answer it", kind: "text", width: "34%" },
              { key: "main_source", label: "Main source", kind: "select", options: ["desk", "expert interview", "both"], width: "124px" },
            ]}
            blank={{ id: `Q${i + 1}.${qs[i].sub_questions.length + 1}`, text: "", issue_type: "numbers", answer_criterion: "", main_source: "desk" }}
            addLabel="Add sub-question"
          />
        </div>
      ))}
      {!locked && (
        <button
          className="add-btn"
          onClick={() => update(["key_questions", "questions"], [...qs, { id: `Q${qs.length + 1}`, text: "", sub_questions: [] }])}
        >
          + Add question
        </button>
      )}
    </div>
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
        <p className="eyebrow">To confirm with the client</p>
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
          { key: "kind", label: "Type", kind: "select", options: ["expert_calls", "other"], width: "120px" },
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

const BODIES: Record<Key, () => React.ReactNode> = {
  background: Background,
  client_situation: () => (
    <RowTable
      p={["client_situation", "rows"]}
      cols={[
        { key: "label", label: "Item", kind: "text", width: "200px" },
        { key: "value", label: "What we know", kind: "text" },
        { key: "status", label: "Status", kind: "select", options: ["from_intake", "public", "gap"], width: "130px" },
      ]}
      blank={{ label: "", value: "", status: "gap" }}
    />
  ),
  key_questions: KeyQuestions,
  hypotheses: () => (
    <RowTable
      p={["hypotheses", "rows"]}
      cols={[
        { key: "q_id", label: "Q", kind: "text", width: "48px" },
        { key: "hypothesis", label: "Hypothesis", kind: "text", width: "20%" },
        { key: "evidence", label: "Evidence so far", kind: "text", width: "18%" },
        { key: "evidence_source", label: "Source", kind: "text", width: "10%" },
        { key: "evidence_score", label: "Score /5", kind: "num", width: "60px" },
        { key: "confidence", label: "Confidence", kind: "select", options: ["High", "Med", "Low"], width: "84px" },
        { key: "cannot_say", label: "What we can't say yet", kind: "text", width: "18%" },
        { key: "expert_validation", label: "Expert must validate", kind: "text", width: "18%" },
      ]}
      blank={{ q_id: "", hypothesis: "", evidence: "", evidence_source: "", evidence_score: 0, confidence: "Low", cannot_say: "", expert_validation: "" }}
      addLabel="Add hypothesis"
    />
  ),
  approach: Approach,
  team_fees: TeamFees,
};

/** Every open question in the draft. The next screen proposes how to close each one. */
export function GapsList() {
  const { draft } = useEd();
  const n = (draft as Proposal).gaps.length;
  return (
    <section id="sec-gaps" className="psec gaps reveal" style={{ "--i": 7 } as React.CSSProperties}>
      <header className="psec-head">
        <div className="psec-top">
          <h2 className="psec-num">Gaps to close before you send</h2>
          <span className="stag stag-gap">{n} open</span>
        </div>
        <p className="gaps-copy">
          What public sources couldn't answer and which hypotheses are still unproven. These are the points your client is most likely to
          push on. Edit, add or remove gaps; the next step proposes how to close each one.
        </p>
      </header>
      <RowTable
        p={["gaps"]}
        cols={[
          { key: "section", label: "Section", kind: "select", options: ["background", "client_situation", "key_questions", "hypotheses", "approach", "team_fees"], width: "130px" },
          { key: "gap", label: "What's missing", kind: "text" },
          { key: "why_it_matters", label: "Why it matters", kind: "text" },
          { key: "who_could_answer", label: "Who would know", kind: "text" },
        ]}
        blank={{ section: "background", gap: "", why_it_matters: "", who_could_answer: "" }}
        addLabel="Add gap"
      />
    </section>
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
