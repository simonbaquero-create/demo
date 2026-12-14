import Link from "next/link";

const PROJECTS = [
  { name: "Vietnam EV 2W batteries", meta: "Dec 10, 2026 · In progress", href: "/projects/vietnam-e2w/proposal" },
  { name: "Japan EV charging market", meta: "Nov 28, 2026 · In progress", href: "#" },
  { name: "SE Asia logistics digitalization", meta: "Nov 20, 2026 · Complete", href: "#" },
];

/** Top bar and project sidebar shared by every screen (Figma: Top Bar + Sidebar). */
export function AppShell({ children, active }: { children: React.ReactNode; active?: string }) {
  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">Arches</span>
        <span className="product">Research Desk</span>
        <span className="spacer" />
        <span className="am-chip"><span className="online" /> Chat with your Account Manager</span>
        <span className="meta">Help</span>
        <span className="meta">Luke P.</span>
      </header>
      <div className="shell">
        <nav className="sidebar">
          <Link href="/" className="new-research">+ New research</Link>
          <p className="meta">Projects</p>
          {PROJECTS.map((p) => (
            <Link key={p.name} href={p.href} className={`project${active === p.name ? " active" : ""}`}>
              <span>{p.name}</span>
              <span className="meta">{p.meta}</span>
            </Link>
          ))}
        </nav>
        <main className="output">{children}</main>
      </div>
    </div>
  );
}
