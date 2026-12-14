import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Arches Research Desk" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // suppressHydrationWarning: browser extensions (e.g. Scribe, Grammarly) add attributes to
  // <html>/<body> before React loads. This only silences attribute mismatches on these two tags.
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
