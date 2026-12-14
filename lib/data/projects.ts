/**
 * Demo project data for the Vietnam E2W battery case.
 *
 * Figures are copied from the Figma demo screens (01c Charts tab, 02a Proposal draft)
 * and are illustrative. In production this module is replaced by a database or API
 * holding Arches primary data (screening answers, transcripts) and secondary research.
 */

export type SourceKind = "arches_interview" | "arches_expert" | "public";

export interface Source {
  id: string;
  kind: SourceKind;
  label: string; // short label shown under charts
  citation: string; // full citation shown on hover / in the source list
  url?: string;
}

export interface DataPoint {
  label: string;
  value?: number; // a single figure
  low?: number; // a range (e.g. a forecast)
  high?: number;
  source_id: string;
  note?: string;
}

export interface Dataset {
  id: string;
  title: string;
  unit: string;
  points: DataPoint[];
}

export interface ValueChainStep {
  step: string;
  summary: string;
  summary_source_id: string;
  players: { name: string; source_id: string }[];
}

export interface KeyPoint {
  text: string;
  status: "public_source" | "needs_expert_validation" | "validated";
}

export interface Slide {
  id: string;
  section: string;
  title: string;
  key_points: KeyPoint[];
  initial_chart_request: string;
}

export interface Project {
  id: string;
  name: string;
  client_context: string;
  sources: Source[];
  datasets: Dataset[];
  value_chain: ValueChainStep[];
  slides: Slide[];
}

const vietnamE2W: Project = {
  id: "vietnam-e2w",
  name: "Vietnam EV two-wheeler battery market",
  client_context:
    "A US investor is assessing entry into Vietnam's e-two-wheeler battery supply chain. Focus: cells and pack assembly, plus the rules for importing cells.",
  sources: [
    { id: "pub_vnexpress", kind: "public", label: "VnExpress", citation: "VnExpress, e-two-wheeler sales reporting (demo citation)" },
    { id: "pub_electrek", kind: "public", label: "Electrek", citation: "Electrek, Vietnam EV market coverage (demo citation)" },
    { id: "pub_vietnamnet", kind: "public", label: "VietNamNet", citation: "VietNamNet, 2026 e-two-wheeler forecast (demo citation)" },
    { id: "pub_etp", kind: "public", label: "Energy Transition Partnership", citation: "Energy Transition Partnership report on battery demand (demo citation)" },
    { id: "ax_screening_battery", kind: "arches_expert", label: "Arches expert (screening answer)", citation: "Arches expert network, screening answers on battery demand (demo)" },
    { id: "ai_transcripts_chain", kind: "arches_interview", label: "Arches interview", citation: "Transcripts from past Arches calls on cell and pack sourcing (demo)" },
  ],
  datasets: [
    {
      id: "e2w_sales",
      title: "Electric two-wheeler sales in Vietnam",
      unit: "units sold",
      points: [
        { label: "2025", value: 700_000, source_id: "pub_vnexpress", note: "approximate" },
        { label: "Jan–Sep 2026", value: 973_000, source_id: "pub_electrek" },
        { label: "2026 forecast", low: 1_200_000, high: 1_300_000, source_id: "pub_vietnamnet", note: "forecast range" },
      ],
    },
    {
      id: "battery_demand_2030",
      title: "Battery demand in Vietnam by 2030",
      unit: "GWh per year",
      points: [
        { label: "Electric two-wheelers", value: 5.4, source_id: "ax_screening_battery" },
        { label: "Passenger EVs", value: 11.5, source_id: "pub_etp" },
        { label: "All uses incl. storage", value: 46.9, source_id: "pub_etp", note: "matches expert figures" },
      ],
    },
    {
      id: "vinfast_scooters_2025",
      title: "VinFast e-scooter sales",
      unit: "units sold",
      points: [{ label: "2025", value: 406_000, source_id: "pub_vnexpress" }],
    },
  ],
  value_chain: [
    { step: "Cells", summary: "80–90% imported, mostly from China", summary_source_id: "ai_transcripts_chain",
      players: [ { name: "CATL", source_id: "pub_electrek" }, { name: "Gotion", source_id: "pub_electrek" }, { name: "LG", source_id: "pub_electrek" }, { name: "Samsung SDI", source_id: "pub_electrek" }, { name: "Gotion–VinES plant, Ha Tinh", source_id: "pub_vnexpress" } ] },
    { step: "BMS", summary: "Chips imported; some local firmware", summary_source_id: "ai_transcripts_chain",
      players: [ { name: "OEM in-house teams", source_id: "ai_transcripts_chain" }, { name: "Pack assemblers with own BMS", source_id: "ai_transcripts_chain" } ] },
    { step: "Pack assembly", summary: "Big OEMs in-house; small brands buy packs", summary_source_id: "ai_transcripts_chain",
      players: [ { name: "VinFast in-house", source_id: "pub_vnexpress" }, { name: "LG–VinFast JV, Hai Phong", source_id: "pub_vnexpress" }, { name: "Local assemblers, Bac Ninh / Bac Giang", source_id: "ai_transcripts_chain" } ] },
    { step: "Vehicle makers", summary: "VinFast sold 406k e-scooters in 2025", summary_source_id: "pub_vnexpress",
      players: [ { name: "VinFast", source_id: "pub_vnexpress" }, { name: "Yadea", source_id: "pub_vnexpress" }, { name: "Honda", source_id: "pub_vnexpress" }, { name: "Dat Bike", source_id: "pub_vnexpress" }, { name: "Selex", source_id: "pub_vnexpress" } ] },
    { step: "Swapping", summary: "Network owner sets the pack standard", summary_source_id: "ai_transcripts_chain",
      players: [ { name: "V-Green (VinFast)", source_id: "pub_vietnamnet" }, { name: "VGX: Selex, Petrolimex + Yadea", source_id: "pub_vietnamnet" }, { name: "Honda + LGES pilot, Hanoi", source_id: "pub_vietnamnet" } ] },
  ],
  slides: [
    {
      id: "our-understanding",
      section: "01 · Our Understanding",
      title: "Vietnam's e-two-wheeler battery chain: where an investor can win",
      key_points: [
        { text: "E2W sales ~700k in 2025; 1.2–1.3M forecast for 2026", status: "public_source" },
        { text: "Big OEMs assemble packs in-house; smaller brands buy them in", status: "needs_expert_validation" },
        { text: "New battery certification adds 2–3 months for importers", status: "needs_expert_validation" },
      ],
      initial_chart_request:
        "Bar chart of E2W sales: 2025, Jan–Sep 2026 and 2026 forecast. Highlight the forecast as a range and show units in thousands",
    },
  ],
};

const PROJECTS: Record<string, Project> = { [vietnamE2W.id]: vietnamE2W };

export function getProject(id: string): Project | undefined {
  return PROJECTS[id];
}

export function getSlide(project: Project, slideId: string): Slide | undefined {
  return project.slides.find((s) => s.id === slideId);
}
