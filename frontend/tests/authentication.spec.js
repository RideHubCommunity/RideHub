
import { test, expect } from "@playwright/test"

test.describe("Flow 2 - Authentication", () => {
    test("rider can log in, retain session and log out", async ({ page }) => {

        const email = "giorgi@ridehub.test"
        const correctPassword = "Password123!"
        const incorrectPassword = "IncorrectPassword123!"

        // STEP 1: Open the login page.
        await test.step("Open the login page", async () => {
            await page.goto("/login")

            await expect(
                page.getByRole("heading", {
                    name: "Get back on the road.",
                    exact: true,
                })
            ).toBeVisible()

            await expect(
                page.getByLabel("Email address", { exact: true })
            ).toBeVisible()

            await expect(
                page.getByLabel("Password", { exact: true })
            ).toBeVisible()
        })

        // STEP 2: Attempt login with an incorrect password.
        await test.step("Reject incorrect credentials", async () => {
            await page.getByLabel("Email address", {
                exact: true,
            }).fill(email)

            await page.getByLabel("Password", {
                exact: true,
            }).fill(incorrectPassword)

            await page.getByRole("button", {
                name: "Log in",
                exact: true,
            }).click()

            const error = page.locator("form").getByRole("alert")

            await expect(error).toBeVisible()
            await expect(error).not.toBeEmpty()

            await expect(page).toHaveURL(/\/login\/?$/)

            await expect(
                page.getByRole("button", {
                    name: "Log in",
                    exact: true,
                })
            ).toBeEnabled()
        })

        // STEP 3: Log in with valid credentials.
        await test.step("Accept correct credentials", async () => {
            await page.getByLabel("Password", {
                exact: true,
            }).fill(correctPassword)

            await page.getByRole("button", {
                name: "Log in",
                exact: true,
            }).click()

            await expect(page).toHaveURL(/\/rider\/?$/)

            await expect(
                page.getByRole("navigation", {
                    name: "Member navigation",
                    exact: true,
                })
            ).toBeVisible()
        })

        // STEP 4: Verify session persistence.
        await test.step("Retain authentication after refresh", async () => {
            await page.reload()

            await expect(page).toHaveURL(/\/rider\/?$/)

            await expect(
                page.getByRole("navigation", {
                    name: "Member navigation",
                    exact: true,
                })
            ).toBeVisible()

            await expect(
                page.getByRole("button", {
                    name: "Log out",
                    exact: true,
                })
            ).toBeVisible()
        })

        // STEP 5: Log out.
        await test.step("Log out and return to the landing page", async () => {
            await page.getByRole("button", {
                name: "Log out",
                exact: true,
            }).click()

            await expect(page).toHaveURL(/8443\/$/)

            await expect(
                page.getByRole("heading", {
                    level: 1,
                    name: /For the people who ride/i,
                })
            ).toBeVisible()

            await expect(
                page.getByRole("link", {
                    name: "Join RideHub",
                    exact: true,
                }).first()
            ).toBeVisible()
        })

        // STEP 6: Verify protected routes after logout.
        await test.step("Prevent member access after logout", async () => {
            await page.goto("/rider")

            await expect(page).toHaveURL(/\/login\/?$/)

            await expect(
                page.getByLabel("Email address", {
                    exact: true,
                })
            ).toBeVisible()
        })
    })
})
