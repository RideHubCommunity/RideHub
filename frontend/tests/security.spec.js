import { test, expect } from "@playwright/test"

test.describe("Flow 5 - Security headers", () => {
    test("every page gets a fresh Content Security Policy and security headers", async ({ request }) => {
        let firstNonce

        // STEP 1: The page allows only scripts that carry its own nonce.
        await test.step("Read the Content Security Policy of the landing page", async () => {
            const response = await request.get("/")
            expect(response.ok()).toBeTruthy()

            const policy = response.headers()["content-security-policy"]
            const match = policy?.match(/script-src 'self' 'nonce-([^']+)' 'strict-dynamic'/)
            expect(match).toBeTruthy()
            firstNonce = match[1]

            // Other sites may not show RideHub inside a frame.
            expect(policy).toContain("frame-ancestors 'none'")

            // The page's own scripts carry the same nonce, so the browser runs them.
            const html = await response.text()
            expect(html).toContain(`nonce="${firstNonce}"`)
        })

        // STEP 2: A new request gets a new nonce, so an old one can't be reused.
        await test.step("Load the page again and get a different nonce", async () => {
            const response = await request.get("/")
            const policy = response.headers()["content-security-policy"]

            expect(policy).toMatch(/'nonce-[^']+'/)
            expect(policy).not.toContain(`'nonce-${firstNonce}'`)
        })

        // STEP 3: Caddy adds the other headers, and nothing reveals the server software.
        await test.step("Check the other security headers", async () => {
            const response = await request.get("/community")
            const headers = response.headers()

            expect(headers["x-frame-options"]).toBe("DENY")
            expect(headers["x-content-type-options"]).toBe("nosniff")
            expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin")
            expect(headers["x-powered-by"]).toBeUndefined()
            expect(headers["server"]).toBeUndefined()
        })

        // STEP 4: Plain HTTP is sent to HTTPS.
        await test.step("Redirect HTTP to HTTPS", async () => {
            const response = await request.get("http://localhost:8080/", { maxRedirects: 0 })

            expect(response.status()).toBe(308)
            expect(response.headers()["location"]).toMatch(/^https:\/\/localhost:8443\//)
        })
    })
})