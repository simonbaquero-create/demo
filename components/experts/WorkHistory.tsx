"use client";

import { Fragment, useState } from "react";

type Role = { title: string; company: string; period: string; current: boolean };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Generic title words never count as "relevant" on their own. */
const GENERIC = new Set(["manager", "director", "head", "senior", "lead", "engineer", "officer", "vp", "president", "chief", "associate", "specialist", "consultant", "analyst", "executive", "staff", "of", "and"]);
const usable = (terms: string[]) => terms.map((t) => t.trim()).filter((t) => t.length > 1 && !GENERIC.has(t.toLowerCase()));

/** Wraps every occurrence of the highlight terms in <mark>. */
function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  const clean = usable(terms);
  if (!clean.length || !text) return <>{text}</>;
  const re = new RegExp(`(${clean.map(esc).join("|")})`, "gi");
  return (
    <>
      {text.split(re).map((part, i) =>
        re.test(part) && clean.some((t) => t.toLowerCase() === part.toLowerCase()) ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>,
      )}
    </>
  );
}

/**
 * An expert's work history: the relevant roles first (those matching the highlights), with the
 * relevant words marked. "Show full work history" expands every role, still highlighted.
 */
export function WorkHistory({ roles, highlights }: { roles: Role[]; highlights: string[] }) {
  const [open, setOpen] = useState(false);
  if (!roles.length) return <span className="muted small">No work history in the search result.</span>;
  const terms = usable(highlights);
  const hit = (r: Role) => terms.some((h) => `${r.title} ${r.company}`.toLowerCase().includes(h.toLowerCase()));
  const relevant = roles.filter(hit);
  const preview = (relevant.length ? relevant : roles).slice(0, 2);
  const shown = open ? roles : preview;
  return (
    <div className="wh">
      <ol className="wh-list">
        {shown.map((r, i) => (
          <li key={`${r.title}-${r.company}-${i}`} className={hit(r) ? "is-relevant" : ""}>
            <span className="wh-role">
              <Highlighted text={r.title} terms={terms} />
              {r.company && (
                <>
                  <span className="muted"> · </span>
                  <Highlighted text={r.company} terms={terms} />
                </>
              )}
            </span>
            <span className="wh-period">{r.current ? (r.period ? r.period : "now") : r.period}</span>
          </li>
        ))}
      </ol>
      {roles.length > preview.length && (
        <button type="button" className="link-button wh-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "Show relevant roles only" : `Show full work history (${roles.length} roles)`}
        </button>
      )}
    </div>
  );
}
