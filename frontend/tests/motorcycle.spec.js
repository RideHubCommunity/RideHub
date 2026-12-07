
import { test, expect } from "@playwright/test"
import { randomUUID } from "node:crypto"

test.describe("Flow 3 - Motorcycle management", () => {
    test("rider can add, edit, update mileage and delete a motorcycle", async ({ page }) => {

        const make = "Yamaha"
        const model = `E2E-Test-${randomUUID().slice(0, 8)}`
        const bikeName = `${make} ${model}`

        let motorcycleUrl

        try {

            // STEP 1: Log in as the demo rider.
            await test.step("Log in as Giorgi", async () => {
                await page.goto("/login")

                await page.getByLabel("Email address", {
                    exact: true,
                }).fill("giorgi@ridehub.test")

                await page.getByLabel("Password", {
                    exact: true,
                }).fill("Password123!")

                await page.getByRole("button", {
                    name: "Log in",
                    exact: true,
                }).click()

                await expect(page).toHaveURL(/\/rider\/?$/)
            })

            // STEP 2: Open My Garage.
            await test.step("Navigate to My Garage", async () => {
                await page.getByRole("navigation", {
                    name: "Member navigation",
                    exact: true,
                }).getByRole("link", {
                    name: "My Garage",
                    exact: true,
                }).click()

                await expect(page).toHaveURL(/\/rider\/garage\/?$/)

                await expect(
                    page.getByRole("heading", {
                        name: "My Garage",
                        exact: true,
                    })
                ).toBeVisible()
            })

            // STEP 3: Create a unique test motorcycle.
            await test.step("Add a new motorcycle", async () => {
                await page.getByRole("button", {
                    name: "Add Motorcycle",
                    exact: true,
                }).first().click()

                const dialog = page.getByRole("dialog", {
                    name: "Add motorcycle",
                    exact: true,
                })

                await expect(dialog).toBeVisible()

                await dialog.getByLabel("Make", {
                    exact: true,
                }).fill(make)

                await dialog.getByLabel("Model", {
                    exact: true,
                }).fill(model)

                await dialog.getByLabel("Year", {
                    exact: true,
                }).fill("2024")

                await dialog.getByLabel("Current mileage (km)", {
                    exact: true,
                }).fill("1000")

                await dialog.getByRole("button", {
                    name: "Add to Garage",
                    exact: true,
                }).click()

                await expect(dialog).toBeHidden()

                const card = page.getByRole("article").filter({
                    has: page.getByRole("heading", {
                        name: bikeName,
                        exact: true,
                    }),
                })

                await expect(card).toBeVisible()

                motorcycleUrl = await card.getByRole("link", {
                    name: /View Motorcycle/i,
                }).getAttribute("href")

                await expect(card.getByText("2024", {
                    exact: true,
                })).toBeVisible()

                await expect(card.getByText("1,000 km", {
                    exact: true,
                })).toBeVisible()
            })

            // STEP 4: Open the motorcycle details.
            await test.step("View motorcycle details and maintenance history", async () => {
                const card = page.getByRole("article").filter({
                    has: page.getByRole("heading", {
                        name: bikeName,
                        exact: true,
                    }),
                })

                await card.getByRole("link", {
                    name: /View Motorcycle/i,
                }).click()

                await expect(page).toHaveURL(
                    /\/rider\/garage\/\d+\/?$/
                )

                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: new RegExp(`2024.*${model}`),
                    })
                ).toBeVisible()

                await expect(
                    page.getByText("No maintenance recorded yet.", {
                        exact: true,
                    })
                ).toBeVisible()
            })

            // STEP 5: Edit the motorcycle year.
            await test.step("Edit the motorcycle", async () => {
                await page.getByRole("button", {
                    name: "Edit Motorcycle",
                    exact: true,
                }).click()

                const dialog = page.getByRole("dialog", {
                    name: "Edit motorcycle",
                    exact: true,
                })

                await expect(dialog).toBeVisible()

                await expect(
                    dialog.getByLabel("Year", { exact: true })
                ).toHaveValue("2024")

                await dialog.getByLabel("Year", {
                    exact: true,
                }).fill("2025")

                await dialog.getByRole("button", {
                    name: "Save Changes",
                    exact: true,
                }).click()

                await expect(dialog).toBeHidden()

                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: new RegExp(`2025.*${model}`),
                    })
                ).toBeVisible()
            })

            // STEP 6: Update the motorcycle mileage.
            await test.step("Update motorcycle mileage", async () => {
                await page.getByRole("button", {
                    name: "Update Mileage",
                    exact: true,
                }).click()

                const dialog = page.getByRole("dialog", {
                    name: "Update mileage",
                    exact: true,
                })

                await expect(dialog).toBeVisible()

                const odometer = dialog.getByLabel(
                    "Odometer reading (km)",
                    { exact: true }
                )

                await expect(odometer).toHaveValue("1000")

                await odometer.fill("1500")

                await dialog.getByRole("button", {
                    name: "Update Mileage",
                    exact: true,
                }).click()

                await expect(dialog).toBeHidden()

                await expect(
                    page.getByText("1,500 km on the odometer", {
                        exact: true,
                    })
                ).toBeVisible()
            })

            // STEP 7: Verify changes persist in the database.
            await test.step("Verify saved changes after refresh", async () => {
                await page.reload()

                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: new RegExp(`2025.*${model}`),
                    })
                ).toBeVisible()

                await expect(
                    page.getByText("1,500 km on the odometer", {
                        exact: true,
                    })
                ).toBeVisible()
            })

            // STEP 8: Delete only our test motorcycle.
            await test.step("Delete the test motorcycle", async () => {
                await page.getByRole("button", {
                    name: "Delete motorcycle",
                    exact: true,
                }).click()

                const dialog = page.getByRole("alertdialog")

                await expect(dialog).toBeVisible()

                await expect(
                    dialog.getByRole("heading", {
                        name: `Delete 2025 ${bikeName}?`,
                        exact: true,
                    })
                ).toBeVisible()

                await dialog.getByRole("button", {
                    name: "Delete motorcycle",
                    exact: true,
                }).click()

                await expect(page).toHaveURL(
                    /\/rider\/garage\/?$/
                )
            })

            // STEP 9: Verify permanent removal.
            await test.step("Verify the motorcycle was removed", async () => {
                await page.reload()

                await expect(
                    page.getByRole("heading", {
                        name: "My Garage",
                        exact: true,
                    })
                ).toBeVisible()

                await expect(
                    page.getByText(/Loading your motorcycles/i)
                ).toBeHidden()

                await expect(
                    page.getByRole("heading", {
                        name: bikeName,
                        exact: true,
                    })
                ).toHaveCount(0)

                await page.goto(motorcycleUrl)

                await expect(
                    page.getByRole("alert").filter({
                        hasText: "This motorcycle isn't in your garage.",
                    })
                ).toBeVisible()
            })

        } finally {

            // CLEANUP: Attempt to remove our test motorcycle
            // if an earlier verification failed.
            if (test.info().errors.length > 0 || motorcycleUrl) {
                try {
                    await page.goto("/rider/garage", {
                        timeout: 10000,
                    })

                    await page.getByText(
                        /Loading your motorcycles/i
                    ).waitFor({
                        state: "hidden",
                        timeout: 5000,
                    })

                    const card = page.getByRole("article").filter({
                        has: page.getByRole("heading", {
                            name: bikeName,
                            exact: true,
                        }),
                    })

                    if (await card.count() === 1) {
                        await card.getByRole("link", {
                            name: /View Motorcycle/i,
                        }).click({ timeout: 5000 })

                        await page.getByRole("button", {
                            name: "Delete motorcycle",
                            exact: true,
                        }).click({ timeout: 5000 })

                        const dialog = page.getByRole("alertdialog")

                        await expect(
                            dialog.getByRole("heading")
                        ).toContainText(bikeName, {
                            timeout: 5000,
                        })

                        await dialog.getByRole("button", {
                            name: "Delete motorcycle",
                            exact: true,
                        }).click({ timeout: 5000 })

                        await expect(page).toHaveURL(
                            /\/rider\/garage\/?$/,
                            { timeout: 5000 }
                        )

                        console.log(`Cleaned up ${bikeName}`)
                    }
                } catch (cleanupError) {
                    console.warn(
                        `Check garage for leftover motorcycle: ${bikeName}`,
                        cleanupError.message
                    )
                }
            }
        }
    })
})
