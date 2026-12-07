/** @type {import('next').NextConfig} */
const nextConfig = {
    // Builds a small self-contained server for the Docker image.
    output: "standalone",
    // Hides the "X-Powered-By: Next.js" header.
    poweredByHeader: false,
    // Stops Next.js from writing AGENTS.md files for AI coding tools.
    agentRules: false,
    experimental: {
        agentUpgrade: false,
    },
}

export default nextConfig