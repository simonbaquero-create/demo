import type { Method } from "./schemas/expert-calls";

/**
 * Arches' ways to close a research gap, as shown on screen 3.
 * leadTimeDays: fill in the real typical lead times. null shows "confirmed by Arches"
 * so the screen never shows an invented number.
 */
export const OFFERINGS: Record<Method, { label: string; badge: "Preview" | "Available"; blurb: string; leadTimeDays: number | null; deliverable: string }> = {
  ai_interview: {
    label: "AI interview",
    badge: "Preview",
    blurb: "AI asks a short set of questions to several experts at once. Good for fast patterns.",
    leadTimeDays: null,
    deliverable: "AI interviews",
  },
  b2b_survey: {
    label: "B2B survey",
    badge: "Available",
    blurb: "Structured questions to a wider panel. Good for shares and rankings.",
    leadTimeDays: null,
    deliverable: "B2B survey",
  },
  expert_call: {
    label: "Expert call",
    badge: "Available",
    blurb: "A 60-minute call with a hand-picked expert. Good for depth.",
    leadTimeDays: null,
    deliverable: "Expert calls",
  },
};

export const leadTimeText = (m: Method) => {
  const d = OFFERINGS[m].leadTimeDays;
  return d == null ? "Typical lead time: confirmed by Arches" : `Typical lead time: ${d} days`;
};
