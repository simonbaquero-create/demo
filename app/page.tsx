import { AppShell } from "@/components/AppShell";
import { HomeIntake } from "@/components/HomeIntake";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <AppShell>
      <HomeIntake />
    </AppShell>
  );
}
