/**
 * Crustdata person search, search only.
 * The skill forbids enrichment (no emails, phones or contact data), so this module
 * calls nothing but POST /person/search, and strips names and profile links before
 * anything reaches the model or the screen.
 */

const ENDPOINT = "https://api.crustdata.com/person/search";
const FIELDS = ["fit", "basic_profile", "experience.employment_details.current", "experience.employment_details.past"];

export interface ExpertProfile {
  id: string; // opaque Crustdata id, kept server-side for recruiting; not shown
  title: string;
  company: string;
  country: string;
  current_since: string | null;
  past_roles: { title: string; company: string; years: string }[];
  fit: string | null;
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
  basic_profile?: { current_title?: string; location?: { country?: string } };
  experience?: { employment_details?: { current?: Job[]; past?: Job[] } };
};

const year = (d?: string) => (d ? d.slice(0, 4) : "");

export function toExpertProfile(raw: RawProfile): ExpertProfile {
  const cur = raw.experience?.employment_details?.current?.[0];
  return {
    id: String(raw.crustdata_person_id ?? ""),
    title: cur?.title ?? raw.basic_profile?.current_title ?? "",
    company: cur?.name ?? "",
    country: raw.basic_profile?.location?.country ?? "",
    current_since: cur?.start_date ?? null,
    past_roles: (raw.experience?.employment_details?.past ?? []).slice(0, 3).map((j) => ({
      title: j.title ?? "",
      company: j.name ?? "",
      years: [year(j.start_date), year(j.end_date)].filter(Boolean).join("–"),
    })),
    fit: raw.fit ?? null,
  };
}

/** Hides people who work at the client or its end client; the skill says to ask before showing them. */
export function hideConflicts(profiles: ExpertProfile[], excludeCompanies: string[]) {
  const ex = excludeCompanies.map((c) => c.trim().toLowerCase()).filter((c) => c.length > 2);
  const kept = profiles.filter((p) => !ex.some((c) => p.company.toLowerCase().includes(c)));
  return { kept, hidden: profiles.length - kept.length };
}

export function crustdataConfigured() {
  return Boolean(process.env.CRUSTDATA_API_KEY);
}

export async function searchPeople(query: string, opts: { limit?: number; excludeCompanies?: string[] } = {}): Promise<SearchResult> {
  const key = process.env.CRUSTDATA_API_KEY;
  if (!key) throw new Error("CRUSTDATA_API_KEY is not set");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "x-api-version": "2025-11-01" },
    body: JSON.stringify({ search: { query, mode: "semantic" }, fields: FIELDS, limit: Math.min(opts.limit ?? 8, 15) }),
  });
  if (!res.ok) throw new Error(`Crustdata search failed (${res.status})`);
  const data = (await res.json()) as { profiles?: RawProfile[]; total_count?: number };
  const { kept, hidden } = hideConflicts((data.profiles ?? []).map(toExpertProfile), opts.excludeCompanies ?? []);
  return { total_count: data.total_count ?? null, profiles: kept, hidden_conflicts: hidden };
}
