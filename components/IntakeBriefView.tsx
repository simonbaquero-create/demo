import type { IntakeResponse } from "@/lib/schemas/intake";

type Brief = NonNullable<IntakeResponse["brief"]>;

/** The intake brief: what the consultant told us about their client's request. */
export function IntakeBriefView({ brief }: { brief: Brief }) {
  const rows: [string, React.ReactNode][] = [
    ["Client's request", <q key="q">{brief.request_verbatim}</q>],
    ["Your client", brief.client_and_department],
    ["Background", brief.background],
    ["Decision to make", brief.decision_to_make],
    ["What they want to know", <ul key="w">{brief.what_they_want_to_know.map((w) => <li key={w}>{w}</li>)}</ul>],
    ["Scope", brief.scope],
    ["Intent and context", brief.intent_and_context],
  ];
  if (brief.other_notes.length) rows.push(["Other notes", <ul key="o">{brief.other_notes.map((o) => <li key={o}>{o}</li>)}</ul>]);
  rows.push(["Confirmed by you", brief.confirmed_by_client]);

  // Only what the consultant confirmed: rows still marked Unconfirmed / Not disclosed are left out.
  const shown = rows.filter(([, v]) => !(typeof v === "string" && /^(unconfirmed|not disclosed)\.?$/i.test(v.trim())));
  return (
    <dl className="brief">
      {shown.map(([k, v]) => (
        <div key={k} className="brief-row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
