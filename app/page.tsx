import { AppShell } from "@/components/AppShell";
import { HomeIntake } from "@/components/HomeIntake";

export default function Home() {
  return (
    <AppShell>
      <HomeIntake userName="Luke" />
    </AppShell>
  );
}
