import { loadTheme, parseTemplate, saveTheme } from "@/lib/template";

export const runtime = "nodejs";

/** GET → the saved firm template theme (or null). */
export async function GET() {
  return Response.json({ theme: await loadTheme() });
}

/** POST multipart { file } (.pptx / .potx) → reads its theme colours, fonts and slide size and saves them for exports. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Attach a .pptx or .potx file." }, { status: 400 });
  if (!/\.(pptx|potx)$/i.test(file.name)) return Response.json({ error: "Use a PowerPoint .pptx or .potx file." }, { status: 400 });
  if (file.size > 50 * 1024 * 1024) return Response.json({ error: "The file is over 50 MB." }, { status: 400 });
  try {
    const theme = await parseTemplate(Buffer.from(await file.arrayBuffer()), file.name);
    await saveTheme(theme);
    return Response.json({ theme });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
}
