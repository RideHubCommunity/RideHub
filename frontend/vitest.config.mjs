import { fileURLToPath, URL } from "node:url"

import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: [
            // Unit tests render components on their own, outside Next.js. So src/lib/router
            // (Next.js routing) is swapped for React Router's in-memory router, which has the
            // same Link, useNavigate and so on. src/test/router.test.jsx tests our Next.js version,
            // and the Playwright tests use the real website.
            { find: /^@\/lib\/router$/, replacement: "react-router-dom" },
            { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) },
        ],
    },
    test: {
        environment: "jsdom",
        setupFiles: ["./src/test/setup.js"],
        include: ["src/**/*.{test,spec}.{js,jsx}"],
        coverage: {
            provider: "v8",
            reporter: ["text", "html"],
            include: ["src/**/*.{js,jsx}"],
            // src/app only connects addresses to pages, and src/proxy.js runs inside the Next.js
            // server. The Playwright tests cover both.
            exclude: ["src/test/**", "src/app/**", "src/proxy.js"],
        },
    },
})