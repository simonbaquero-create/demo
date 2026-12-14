/**
 * Re-mounts on every navigation, so each screen enters with a short fade-and-rise.
 * (Layouts persist between routes; templates don't, which is what makes this work.)
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="screen-enter">{children}</div>;
}
