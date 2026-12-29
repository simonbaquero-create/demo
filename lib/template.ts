import JSZip from "jszip";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { kv, kvEnabled } from "./store/kv";
import path from "node:path";

/**
 * The firm's PowerPoint template, reduced to what the export can apply: theme colours,
 * heading/body fonts and slide size. (pptxgenjs can't reuse a template's slide masters, so the
 * export matches the template's look, not its exact layouts.)
 */
export interface DeckTheme {
  name: string;
  colors: { dark: string; light: string; accent: string[] }; // hex without '#'
  fonts: { heading: string; body: string };
  size: { widthIn: number; heightIn: number };
  uploaded_at: string;
}

export const DEFAULT_THEME: DeckTheme = {
  name: "Arches default",
  colors: { dark: "343C45", light: "FFFFFF", accent: ["0061A6", "0B5560", "B0670A", "A5532A", "8FB8D8", "5C3D8F"] },
  fonts: { heading: "Georgia", body: "Arial" },
  size: { widthIn: 13.333, heightIn: 7.5 },
  uploaded_at: "",
};

const EMU_PER_IN = 914400;

function colorOf(xml: string, tag: string): string | null {
  const m = new RegExp(`<a:${tag}>([\\s\\S]*?)</a:${tag}>`).exec(xml);
  if (!m) return null;
  const srgb = /<a:srgbClr val="([0-9A-Fa-f]{6})"/.exec(m[1]);
  if (srgb) return srgb[1].toUpperCase();
  const sys = /<a:sysClr[^>]*lastClr="([0-9A-Fa-f]{6})"/.exec(m[1]);
  return sys ? sys[1].toUpperCase() : null;
}

/** Reads theme colours, fonts and slide size from a .pptx or .potx file. */
export async function parseTemplate(buf: Buffer, name: string): Promise<DeckTheme> {
  const zip = await JSZip.loadAsync(buf);
  const themeFile = Object.keys(zip.files).filter((f) => /^ppt\/theme\/theme\d+\.xml$/.test(f)).sort()[0];
  if (!themeFile) throw new Error("No theme found: upload a PowerPoint .pptx or .potx file.");
  const theme = await zip.file(themeFile)!.async("string");
  const clr = /<a:clrScheme[\s\S]*?<\/a:clrScheme>/.exec(theme)?.[0] ?? "";
  const accent = [1, 2, 3, 4, 5, 6].map((i) => colorOf(clr, `accent${i}`)).filter((c): c is string => Boolean(c));
  const major = /<a:majorFont>[\s\S]*?<a:latin typeface="([^"]*)"/.exec(theme)?.[1];
  const minor = /<a:minorFont>[\s\S]*?<a:latin typeface="([^"]*)"/.exec(theme)?.[1];
  const pres = (await zip.file("ppt/presentation.xml")?.async("string")) ?? "";
  const sz = /<p:sldSz cx="(\d+)" cy="(\d+)"/.exec(pres);
  return {
    name,
    colors: { dark: colorOf(clr, "dk2") ?? colorOf(clr, "dk1") ?? DEFAULT_THEME.colors.dark, light: colorOf(clr, "lt1") ?? "FFFFFF", accent: accent.length ? accent : DEFAULT_THEME.colors.accent },
    fonts: { heading: major || DEFAULT_THEME.fonts.heading, body: minor || DEFAULT_THEME.fonts.body },
    size: sz ? { widthIn: Number(sz[1]) / EMU_PER_IN, heightIn: Number(sz[2]) / EMU_PER_IN } : DEFAULT_THEME.size,
    uploaded_at: new Date().toISOString(),
  };
}

const themePath = () => path.join(process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/research-desk" : path.join(process.cwd(), ".data")), "templates", "theme.json");

export async function saveTheme(t: DeckTheme) {
  if (kvEnabled) {
    await kv.set("rd:theme", JSON.stringify(t));
    return;
  }
  await mkdir(path.dirname(themePath()), { recursive: true });
  await writeFile(themePath(), JSON.stringify(t, null, 2), "utf8");
}

export async function loadTheme(): Promise<DeckTheme | null> {
  try {
    if (kvEnabled) {
      const raw = await kv.get("rd:theme");
      return raw ? (JSON.parse(raw) as DeckTheme) : null;
    }
    return JSON.parse(await readFile(themePath(), "utf8")) as DeckTheme;
  } catch {
    return null;
  }
}
