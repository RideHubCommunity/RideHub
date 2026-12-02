
import { test, expect } from "@playwright/test"

test.describe("Flow 1 - Visitor access and protected routes", () => {
    test("visitor can explore RideHub but must log in to participate", async ({ page }) => {

        // STEP 1: Verify the landing page loads.
        await test.step("Open the RideHub landing page", async () => {
            await page.goto("/")

            await expect(
                page.getByRole("heading", {
                    level: 1,
                    name: /For the people who ride/i,
                })
            ).toBeVisible()
        })

        // STEP 2: Verify registration navigation.
        await test.step("Navigate to registration", async () => {
            await page.getByRole("link", {
                name: "Join RideHub",
                exact: true,
            }).first().click()

            await expect(page).toHaveURL(/\/register\/?$/)

            await page.goto("/")
        })

        // STEP 3: Navigate to the Community.
        await test.step("Explore the Community", async () => {
            await page.getByRole("link", {
                name: "Explore RideHub",
                exact: true,
            }).click()

            await expect(page).toHaveURL(/\/community\/?$/)

            await expect(
                page.getByRole("heading", {
                    name: "The Feed",
                    exact: true,
                })
            ).toBeVisible()
        })

        // STEP 4: Verify real posts are visible.
        await test.step("Verify public posts are available", async () => {
            const posts = page.locator("article[id^='post-']")

            await expect(posts.first()).toBeVisible()

            expect(await posts.count()).toBeGreaterThan(0)
        })

        // STEP 5: Verify visitors cannot create posts.
        await test.step("Verify visitor posting restrictions", async () => {
            await expect(
                page.getByText(
                    "Join RideHub to post, appreciate and comment.",
                    { exact: true }
                )
            ).toBeVisible()

            await expect(
                page.getByRole("button", {
                    name: "Post",
                    exact: true,
                })
            ).toHaveCount(0)
        })

        // STEP 6: Verify visitors can expand comments.
        await test.step("Open the public comments section", async () => {
            const firstPost = page.locator(
                "article[id^='post-']"
            ).first()

            await firstPost.getByRole("button", {
                name: "Comments",
                exact: true,
            }).click()

            await expect(
                firstPost.getByRole("button", {
                    name: "Hide comments",
                    exact: true,
                })
            ).toHaveAttribute("aria-expanded", "true")
        })

        // STEP 7: Verify appreciating requires login.
        await test.step("Redirect visitors to login when appreciating a post", async () => {
            const firstPost = page.locator(
                "article[id^='post-']"
            ).first()

            await firstPost.getByRole("button", {
                name: "Appreciate",
                exact: true,
            }).click()

            await expect(page).toHaveURL(/\/login\/?$/)
        })

        // STEP 8: Verify protected member routes.
        await test.step("Prevent direct access to the rider overview", async () => {
            await page.goto("/rider")

            await expect(page).toHaveURL(/\/login\/?$/)
        })
    })
})
