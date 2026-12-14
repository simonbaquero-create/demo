import type { IntakeResponse } from "@/lib/schemas/intake";

type Brief = NonNullable<IntakeResponse["brief"]>;

/** The skill's intake brief, laid out as a page. */
export function IntakeBriefView({ brief }: { brief: Brief }) {
  const rows: [string, React.ReactNode][] = [
    ["Request (client's words)", <q key="q">{brief.request_verbatim}</q>],
    ["Client and department", brief.client_and_department],
    ["Background", brief.background],
    ["Decision to make", brief.decision_to_make],
    ["What they want to know", <ul key="w">{brief.what_they_want_to_know.map((w) => <li key={w}>{w}</li>)}</ul>],
    ["Scope", brief.scope],
    ["Intent and context", brief.intent_and_context],
  ];
  if (brief.unconfirmed.length) rows.push(["Unconfirmed", <ul key="u">{brief.unconfirmed.map((u) => <li key={u}>{u}</li>)}</ul>]);
  if (brief.other_notes.length) rows.push(["Other notes", <ul key="o">{brief.other_notes.map((o) => <li key={o}>{o}</li>)}</ul>]);
  rows.push(["Confirmed by client", brief.confirmed_by_client]);

  return (
    <dl className="brief">
      {rows.map(([k, v]) => (
        <div key={k} className="brief-row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
