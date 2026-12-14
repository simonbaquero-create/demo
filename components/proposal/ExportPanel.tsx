"use client";

import { useEffect, useRef, useState } from "react";

type Theme = { name: string; colors: { dark: string; accent: string[] }; fonts: { heading: string; body: string }; size: { widthIn: number; heightIn: number } };

/** Download the proposal as PowerPoint, in the firm's template colours, fonts and slide size. */
export function ExportPanel({ projectId, flush }: { projectId: string; flush: () => Promise<boolean> }) {
  const [theme, setTheme] = useState<Theme | null>(null);
  const [busy, setBusy] = useState<"upload" | "download" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/template").then((r) => r.json()).then((d: { theme: Theme | null }) => setTheme(d.theme)).catch(() => {});
  }, []);

  async function upload(file: File) {
    setBusy("upload");
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/template", { method: "POST", body: fd });
      const d = (await res.json()) as { theme?: Theme; error?: string };
      if (!res.ok || !d.theme) throw new Error(d.error ?? "Upload failed");
      setTheme(d.theme);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }

  async function download() {
    setBusy("download");
    setError(null);
    try {
      if (!(await flush())) throw new Error("Your edits couldn't be saved first.");
      window.location.href = `/api/projects/${projectId}/proposal/pptx`;
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setTimeout(() => setBusy(null), 1200);
    }
  }

  return (
    <div className="export">
      <p className="sub-title">Export</p>
      <button type="button" className="btn" disabled={busy !== null} onClick={() => void download()}>
        {busy === "download" ? "Preparing PowerPoint…" : "Download PowerPoint"}
      </button>
      <div className="export-tpl">
        {theme ? (
          <span className="small">
            Template: <strong>{theme.name}</strong>{" "}
            <span className="swatches" aria-hidden="true">
              {[theme.colors.dark, ...theme.colors.accent.slice(0, 4)].map((c) => (
                <span key={c} className="swatch" style={{ background: `#${c}` }} />
              ))}
            </span>
            <span className="muted"> · {theme.fonts.heading} / {theme.fonts.body}</span>
          </span>
        ) : (
          <span className="small muted">No template yet: the export uses Arches defaults.</span>
        )}
        <label className="link-button">
          {busy === "upload" ? "Reading template…" : theme ? "Replace template" : "Upload your firm's template (.pptx, .potx)"}
          <input
            ref={input}
            type="file"
            accept=".pptx,.potx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            className="sr-only"
            disabled={busy !== null}
            onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])}
          />
        </label>
        <span className="muted small">The export uses your template&apos;s colours, fonts and slide size; slide layouts follow Arches&apos; standard.</span>
      </div>
      {error && <p className="note">{error}</p>}
    </div>
  );
}
