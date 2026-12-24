import { crustdataKey } from "./request-keys";

/**
 * Crustdata person search, search only:
 *   POST https://api.crustdata.com/person/search  (x-api-version 2025-11-01, semantic mode)
 * No enrichment endpoint is ever called (no emails, phones or contact data). Only whitelisted
 * fields are kept; names and profile links never reach the model or the screen. The Crustdata
 * person id stays server-side so Arches can recruit the expert once calls are requested.
 */

const ENDPOINT = "https://api.crustdata.com/person/search";
/**
 * Default fields follow the docs' semantic-search example: fit + basic_profile (0.03 credits per result).
 * Current employment adds the company name but is a premium group (+0.1 credits per result), so it's
 * opt-in with CRUSTDATA_INCLUDE_EMPLOYMENT=1. Without it, the company comes from the headline.
 */
export function searchFields(): string[] {
  // "experience" returns current and past roles (work history); documented in the search guide's field examples.
  return process.env.CRUSTDATA_INCLUDE_EMPLOYMENT === "1" ? ["fit", "basic_profile", "experience"] : ["fit", "basic_profile"];
}

export interface ExpertProfile {
  crustdata_id: string; // server-side only
  title: string;
  headline: string;
  company: string;
  country: string;
  city: string;
  current_since: string | null;
  fit: string | null; // strong | possible | weak (semantic mode)
  /** Current roles first, then past roles (needs CRUSTDATA_INCLUDE_EMPLOYMENT=1). */
  history: WorkRole[];
}

export interface WorkRole {
  title: string;
  company: string;
  period: string; // e.g. "2019–2023", "2021–now", or "" when Crustdata gives no dates
  current: boolean;
}

export interface SearchResult {
  total_count: number | null;
  profiles: ExpertProfile[];
  hidden_conflicts: number;
}

type Job = { title?: string; name?: string; start_date?: string; end_date?: string };
type RawProfile = {
  crustdata_person_id?: string | number;
  fit?: string | null;
  basic_profile?: {
    current_title?: string;
    headline?: string;
    location?: { raw?: string; city?: string; country?: string };
  };
  experience?: { employment_details?: { current?: Job[]; past?: Job[] } };
};

const yr = (d?: string) => (d && /^\d{4}/.test(d) ? d.slice(0, 4) : "");
function toRole(j: Job, current: boolean): WorkRole {
  const s = yr(j.start_date), e = current ? "now" : yr(j.end_date);
  return { title: scrub(j.title), company: scrub(j.name), period: s && e ? `${s}–${e}` : s ? `${s}–` : e ? `until ${e}` : "", current };
}

const CONTACT = /(https?:\/\/\S+|www\.\S+|\S+@\S+\.\S+|\+?\d[\d\s().-]{8,}\d)/gi;
const scrub = (s = "") => s.replace(CONTACT, "").replace(/\s{2,}/g, " ").trim();

/** "Plant Manager at Acme Foods | …" → "Acme Foods" (best effort when employment isn't requested). */
export function companyFromHeadline(headline?: string): string {
  const m = /\s(?:at|@)\s+([^|·,•\-–]+)/i.exec(scrub(headline));
  return m ? m[1].trim() : "";
}

export function toExpertProfile(raw: RawProfile): ExpertProfile {
  const cur = raw.experience?.employment_details?.current?.[0];
  const loc = raw.basic_profile?.location;
  return {
    crustdata_id: String(raw.crustdata_person_id ?? ""),
    title: scrub(cur?.title ?? raw.basic_profile?.current_title),
    headline: scrub(raw.basic_profile?.headline).slice(0, 200),
    company: scrub(cur?.name) || companyFromHeadline(raw.basic_profile?.headline),
    country: loc?.country ?? "",
    city: loc?.city ?? "",
    current_since: cur?.start_date ?? null,
    fit: raw.fit ?? null,
    history: [
      ...(raw.experience?.employment_details?.current ?? []).map((j) => toRole(j, true)),
      ...(raw.experience?.employment_details?.past ?? []).map((j) => toRole(j, false)),
    ].filter((r) => r.title || r.company).slice(0, 12),
  };
}

/** Hides people who work at the consultant's client; they're never proposed for calls. */
export function hideConflicts(profiles: ExpertProfile[], excludeCompanies: string[]) {
  const ex = excludeCompanies.map((c) => c.trim().toLowerCase()).filter((c) => c.length > 2);
  const kept = profiles.filter((p) => !ex.some((c) => p.company.toLowerCase().includes(c) || p.headline.toLowerCase().includes(c)));
  return { kept, hidden: profiles.length - kept.length };
}

export function crustdataConfigured() {
  return Boolean(crustdataKey());
}

export async function searchPeople(
  query: string,
  opts: { limit?: number; excludeCompanies?: string[]; fetchImpl?: typeof fetch } = {},
): Promise<SearchResult> {
  const key = crustdataKey();
  if (!key) throw new Error("CRUSTDATA_API_KEY is not set");
  const res = await (opts.fetchImpl ?? fetch)(ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "x-api-version": "2025-11-01" },
    body: JSON.stringify({ search: { query, mode: "semantic" }, fields: searchFields(), limit: Math.min(Math.max(opts.limit ?? 50, 1), 50) }),
  });
  if (!res.ok) throw new Error(`Crustdata search failed (${res.status})`);
  const data = (await res.json()) as { profiles?: RawProfile[]; total_count?: number };
  const { kept, hidden } = hideConflicts((data.profiles ?? []).map(toExpertProfile), opts.excludeCompanies ?? []);
  return { total_count: data.total_count ?? null, profiles: kept, hidden_conflicts: hidden };
}
