"use client";

import { useEffect, useState } from "react";

const FIELDS = [
  { header: "x-anthropic-key", label: "Anthropic API key" },
  { header: "x-crustdata-key", label: "Crustdata API key" },
];
const storageKey = (header: string) => `research-desk:${header}`;

/** Headers carrying the keys saved in this browser, for the API calls that run agents. */
export function keyHeaders(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const { header } of FIELDS) {
    const v = localStorage.getItem(storageKey(header));
    if (v) out[header] = v;
  }
  return out;
}

/** Top-bar panel to save or clear the keys. They stay in this browser's local storage. */
export function ApiKeys() {
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => setValues(keyHeaders()), []);

  function change(header: string, raw: string) {
    const v = raw.replace(/[^\x21-\x7e]/g, ""); // keys are printable ASCII; anything else can't go in a header
    if (v) localStorage.setItem(storageKey(header), v);
    else localStorage.removeItem(storageKey(header));
    setValues((cur) => ({ ...cur, [header]: v }));
  }

  return (
    <details className="api-keys">
      <summary>API keys</summary>
      <div>
        {FIELDS.map(({ header, label }) => (
          <label key={header}>
            {label}
            <input type="password" autoComplete="off" spellCheck={false} value={values[header] ?? ""} onChange={(e) => change(header, e.target.value)} />
          </label>
        ))}
        <p className="meta">Saved in this browser only and sent with your requests. Clear a field to remove it. Don&apos;t use on a shared computer.</p>
      </div>
    </details>
  );
}
