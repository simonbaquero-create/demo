import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Opening the app through the Network URL (for example 192.168.x.x) would otherwise block the dev scripts,
  // so the page never becomes interactive and buttons stay greyed out.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*", "*.local"],
  // The Agent SDK spawns the bundled Claude Code binary, so Next must not bundle it.
  serverExternalPackages: ["@anthropic-ai/claude-agent-sdk", "pptxgenjs", "jszip"],
};

export default nextConfig;
