"use client";

import type { Path } from "@/lib/edits";
import { type Proposal, SECTION_ORDER, SourceTag } from "@/lib/schemas/proposal";
import { ExhibitEditor } from "./ExhibitEditor";
import { getIn, Num, RemoveBtn, RowTable, Select, Text, TextList, useEd } from "./fields";

type Key = (typeof SECTION_ORDER)[number][0];

const blankExhibit = {
  kind: "bar", title: "", unit: "", year: "", source: "", accessed: "", categories: [""], series: [{ name: "", values: [null] }],
  columns: [], rows: [], note: "",
};

export function tagClass(tag: string) {
  return `stag stag-${tag.toLowerCase().replace(/[^a-z]+/g, "-")}`;
}

function SectionHead({ k, label }: { k: Key; label: string }) {
  return (
    <header className="psec-head">
      <div className="psec-top">
        <span className="psec-num">{label}</span>
        <Select p={[k, "tag"]} options={SourceTag.options} />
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
      <div className="confirm-box">
        <p className="eyebrow">To confirm with experts</p>
        <TextList p={["background", "to_confirm_with_experts"]} />
      </div>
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
              { key: "id", label: "ID", kind: "text", width: "70px" },
              { key: "text", label: "Sub-question", kind: "text" },
              { key: "main_source", label: "Main source", kind: "select", options: ["desk", "expert interview", "both"], width: "150px" },
            ]}
            blank={{ id: `Q${i + 1}.${qs[i].sub_questions.length + 1}`, text: "", main_source: "desk" }}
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

function ExpertSample() {
  const { draft, update, locked } = useEd();
  const segs = (draft as Proposal).expert_sample.segments;
  return (
    <>
      {segs.map((s, i) => {
        const p: Path = ["expert_sample", "segments", i];
        return (
          <div key={i} className="segment">
            <div className="segment-head">
              <Text p={[...p, "name"]} className="segment-name" single placeholder="Segment" />
              {s.thin_results && <span className="stag stag-gap">Thin: custom recruiting</span>}
              {!locked && <RemoveBtn onClick={() => update(["expert_sample", "segments"], segs.filter((__, j) => j !== i))} label="Remove segment" />}
            </div>
            <div className="segment-meta">
              <label>Search <Text p={[...p, "search_query"]} single /></label>
              <label>Planned calls <Num p={[...p, "planned_calls"]} /></label>
              <label>Matches <Num p={[...p, "profiles_found"]} /></label>
            </div>
            <RowTable
              p={[...p, "profiles"]}
              cols={[
                { key: "n", label: "#", kind: "num", width: "56px" },
                { key: "title", label: "Title", kind: "text" },
                { key: "company", label: "Company", kind: "text" },
                { key: "country", label: "Country", kind: "text", width: "100px" },
                { key: "tenure", label: "Tenure", kind: "text", width: "100px" },
                { key: "relevance", label: "Relevance", kind: "text" },
              ]}
              blank={{ n: s.profiles.length + 1, title: "", company: "", country: "", tenure: "", relevance: "" }}
              addLabel="Add profile"
            />
          </div>
        );
      })}
      {!locked && (
        <button
          className="add-btn"
          onClick={() =>
            update(["expert_sample", "segments"], [
              ...segs,
              { name: "", search_query: "", q_ids: [], planned_calls: 0, profiles_found: 0, profiles: [], thin_results: false },
            ])
          }
        >
          + Add segment
        </button>
      )}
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
      <p className="sample-banner">SAMPLE · placeholder team and fees, replace before sending</p>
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
        { key: "q_id", label: "Q", kind: "text", width: "64px" },
        { key: "hypothesis", label: "Hypothesis", kind: "text" },
        { key: "evidence", label: "Evidence so far", kind: "text" },
        { key: "evidence_source", label: "Source", kind: "text", width: "130px" },
        { key: "confidence", label: "Confidence", kind: "select", options: ["High", "Med", "Low"], width: "100px" },
        { key: "expert_validation", label: "Expert must validate", kind: "text" },
      ]}
      blank={{ q_id: "", hypothesis: "", evidence: "", evidence_source: "", confidence: "Low", expert_validation: "" }}
      addLabel="Add hypothesis"
    />
  ),
  approach: Approach,
  expert_sample: ExpertSample,
  team_fees: TeamFees,
};

export function ProposalSections() {
  const { draft } = useEd();
  return (
    <>
      {SECTION_ORDER.map(([k, label]) => {
        const Body = BODIES[k];
        return (
          <section key={k} id={`sec-${k}`} className={`psec ${String(getIn(draft, [k, "tag"])) === "Gap" ? "is-gap" : ""}`}>
            <SectionHead k={k} label={label} />
            <Body />
          </section>
        );
      })}
    </>
  );
}
