
import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
    testDir: "./tests",

    // Run sequentially to avoid shared database conflicts.
    fullyParallel: false,
    workers: 1,

    // Prevent accidental test.only commits.
    forbidOnly: !!process.env.CI,

    // Avoid repeating database-changing operations automatically.
    retries: 0,

    timeout: 60000,

    expect: {
        timeout: 10000,
    },

    reporter: [
        ["list"],
        ["html", { open: "never" }],
    ],

    use: {
        baseURL: "https://localhost:8443",

        // Docker uses a local HTTPS certificate.
        ignoreHTTPSErrors: true,

        headless: true,

        actionTimeout: 15000,
        navigationTimeout: 30000,

        screenshot: "only-on-failure",
        video: "retain-on-failure",
        trace: "retain-on-failure",
    },

    projects: [
        {
            name: "chromium",
            use: {
                ...devices["Desktop Chrome"],
            },
        },
        {
            name: "firefox",
            use: {
                ...devices["Desktop Firefox"],
            },
        },
        {
            name: "webkit",
            use: {
                ...devices["Desktop Safari"],
            },
        },
    ],
})
