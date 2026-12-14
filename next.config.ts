import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Agent SDK spawns the bundled Claude Code binary, so Next must not bundle it.
  serverExternalPackages: ["@anthropic-ai/claude-agent-sdk", "pptxgenjs", "jszip"],
};

export default nextConfig;
