
import { test, expect } from "@playwright/test"
import { randomUUID } from "node:crypto"

test.describe("Flow 4 - Appointment lifecycle", () => {
    test("rider books, workshop approves, and rider cancels an appointment", async ({
        page,
        browser,
    }) => {
        test.setTimeout(120000)

        const shopName = "Moto Garage Tbilisi"
        const notes = `E2E-Appointment-${randomUUID().slice(0, 8)}`

        let appointmentStart
        let appointmentId
        let dayValue
        let slotValue
        let workshopContext
        let cancelled = false

        async function login(targetPage, email) {
            await targetPage.goto("/login")

            await targetPage.getByLabel("Email address", {
                exact: true,
            }).fill(email)

            await targetPage.getByLabel("Password", {
                exact: true,
            }).fill("Password123!")

            await targetPage.getByRole("button", {
                name: "Log in",
                exact: true,
            }).click()

            await expect(
                targetPage.getByRole("navigation", {
                    name: "Member navigation",
                })
            ).toBeVisible()
        }

        async function openBooking() {
            await page.goto("/mechanics")

            await expect(
                page.getByRole("heading", {
                    name: "Find a Mechanic",
                    exact: true,
                })
            ).toBeVisible()

            const shopCard = page.locator("article").filter({
                has: page.getByRole("heading", {
                    name: shopName,
                    exact: true,
                }),
            })

            await expect(shopCard).toHaveCount(1)

            await shopCard.getByRole("button", {
                name: /^Book/,
            }).click()

            const dialog = page.getByRole("dialog")

            await expect(
                dialog.getByRole("heading", {
                    name: `Book ${shopName}`,
                    exact: true,
                })
            ).toBeVisible()

            return dialog
        }

        function appointmentRow(status) {
            return page.locator("li").filter({
                has: page.getByRole("heading", {
                    name: shopName,
                    exact: true,
                }),
            }).filter({
                has: page.locator(
                    `time[datetime="${appointmentStart}"]`
                ),
            }).filter({
                has: page.getByText(status, {
                    exact: true,
                }),
            })
        }

async function openAppointment(status) {
    const rows = appointmentRow(status)

    // Wait for appointments to finish loading.
    await expect(rows.first()).toBeVisible()

    const count = await rows.count()

    // Multiple cancelled appointments can share
    // the same workshop and appointment time.
    for (let i = 0; i < count; i++) {
        await rows.nth(i).getByRole("button", {
            name: /^View details/,
        }).click()

        const dialog = page.getByRole("dialog")

        await expect(dialog).toBeVisible()

        const matchingNotes = dialog.getByText(notes, {
            exact: true,
        })

        if (await matchingNotes.isVisible()) {
            await expect(matchingNotes).toBeVisible()

            await expect(
                dialog.getByText(status, {
                    exact: true,
                })
            ).toBeVisible()

            return dialog
        }

        // This is a different appointment.
        // Close it without making any changes.
        await page.keyboard.press("Escape")
        await expect(dialog).toBeHidden()
    }

    throw new Error(
        `Could not find appointment ${appointmentId} ` +
        `with status ${status} and notes ${notes}`
    )
}


        try {
            await test.step("Log in as the demo rider", async () => {
                await login(page, "giorgi@ridehub.test")
                await expect(page).toHaveURL(/\/rider\/?$/)
            })

            await test.step("Book an available appointment", async () => {
                const dialog = await openBooking()

                const motorcycle = dialog.getByLabel("Motorcycle", {
                    exact: true,
                })

                const service = dialog.getByLabel("Service", {
                    exact: true,
                })

                const date = dialog.getByLabel("Date", {
                    exact: true,
                })

                const time = dialog.getByLabel("Time", {
                    exact: true,
                })

                await expect(motorcycle).toBeVisible()
                await expect(service).toBeVisible()
                await expect(date).toBeVisible()
                await expect(time).toBeVisible()

                await motorcycle.selectOption({ index: 0 })
                await service.selectOption({ index: 0 })
                await date.selectOption({ index: 0 })
                await time.selectOption({ index: 0 })

                dayValue = await date.inputValue()
                slotValue = await time.inputValue()

                await dialog.getByLabel(
                    "What should the mechanic know? (optional)",
                    { exact: true }
                ).fill(notes)

                const responsePromise = page.waitForResponse(
                    (response) =>
                        response.request().method() === "POST" &&
                        /\/appointments\/?$/.test(
                            new URL(response.url()).pathname
                        )
                )

                await dialog.getByRole("button", {
                    name: "Send appointment request",
                    exact: true,
                }).click()

                const response = await responsePromise

                expect(response.ok()).toBeTruthy()

                const appointment = await response.json()

                appointmentId = appointment.id
                appointmentStart =
                    `${appointment.date}T${appointment.time}Z`

                expect(appointment.status).toBe("pending")
                expect(appointment.notes).toBe(notes)
                expect(String(appointment.availability_id))
                    .toBe(slotValue)

                await expect(dialog).toBeHidden()

                await expect(
                    page.getByRole("status").filter({
                        hasText: `Your request was sent to ${shopName}.`,
                    })
                ).toBeVisible()

                await page.getByRole("link", {
                    name: "See your appointments",
                    exact: true,
                }).click()
            })

            await test.step("Verify the pending appointment", async () => {
                await expect(page).toHaveURL(/\/rider\/appointments/)

                await expect(
                    page.getByRole("heading", {
                        name: "Appointments",
                        exact: true,
                    })
                ).toBeVisible()

                await openAppointment("Pending")

                await page.keyboard.press("Escape")
                await expect(page.getByRole("dialog")).toBeHidden()
            })

            await test.step("Log in as the workshop", async () => {
                workshopContext = await browser.newContext({
                    baseURL: "https://localhost:8443",
                    ignoreHTTPSErrors: true,
                })

                const workshopPage =
                    await workshopContext.newPage()

                await login(
                    workshopPage,
                    "garage@ridehub.test"
                )

                await expect(workshopPage)
                    .toHaveURL(/\/workshop\/?$/)

                await workshopPage.getByRole("navigation", {
                    name: "Member navigation",
                }).getByRole("link", {
                    name: "Booking Requests",
                    exact: true,
                }).click()

                await expect(
                    workshopPage.getByRole("heading", {
                        name: "Booking Requests",
                        exact: true,
                    })
                ).toBeVisible()

                const request = workshopPage.locator("li").filter({
                    hasText: notes,
                })

                await expect(request).toHaveCount(1)

                await expect(
                    request.locator("time")
                ).toHaveAttribute("datetime", appointmentStart)

                await test.step("Approve only our test request", async () => {
                    const approvalResponse =
                        workshopPage.waitForResponse(
                            (response) =>
                                response.request().method() === "PUT" &&
                                new URL(response.url()).pathname.endsWith(
                                    `/appointments/${appointmentId}/status`
                                )
                        )

                    await request.getByRole("button", {
                        name: /^Accept(?!ing)\s*.+request$/i,
                    }).click()

                    const response = await approvalResponse

                    expect(response.ok()).toBeTruthy()

                    await expect(request).toHaveCount(0)

                    await expect(
                        workshopPage.getByText(
                            /^Accepted .+ booking for .+\.$/
                        )
                    ).toBeVisible()
                })
            })

            await test.step("Verify the rider sees Approved", async () => {
                await page.reload()

                await openAppointment("Approved")
            })

            await test.step("Cancel the approved appointment", async () => {
                const dialog = page.getByRole("dialog")

                await expect(
                    dialog.getByText(notes, { exact: true })
                ).toBeVisible()

                await dialog.getByRole("button", {
                    name: "Cancel appointment",
                    exact: true,
                }).click()

                const confirmation = page.getByRole("alertdialog")

                await expect(
                    confirmation.getByRole("heading", {
                        name: `Cancel your appointment at ${shopName}?`,
                        exact: true,
                    })
                ).toBeVisible()

                const cancellationResponse =
                    page.waitForResponse(
                        (response) =>
                            response.request().method() === "DELETE" &&
                            new URL(response.url()).pathname.endsWith(
                                `/appointments/${appointmentId}`
                            )
                    )

                await confirmation.getByRole("button", {
                    name: "Cancel appointment",
                    exact: true,
                }).click()

                const response = await cancellationResponse

                expect(response.ok()).toBeTruthy()

                const appointment = await response.json()

                expect(appointment.status).toBe("cancelled")
                expect(appointment.id).toBe(appointmentId)

                cancelled = true

                await expect(confirmation).toBeHidden()

                await expect(
                    page.getByText(
                        `Your appointment at ${shopName} was cancelled.`,
                        { exact: true }
                    )
                ).toBeVisible()
            })

            await test.step("Verify cancellation persists after refresh", async () => {
                await page.reload()

                const dialog = await openAppointment("Cancelled")

                await expect(
                    dialog.getByRole("button", {
                        name: "Cancel appointment",
                        exact: true,
                    })
                ).toHaveCount(0)

                await page.keyboard.press("Escape")
                await expect(dialog).toBeHidden()
            })

            await test.step("Verify the original time slot is available again", async () => {
                const dialog = await openBooking()

                const date = dialog.getByLabel("Date", {
                    exact: true,
                })

                const time = dialog.getByLabel("Time", {
                    exact: true,
                })

                await expect(date).toBeVisible()

                await date.selectOption(dayValue)

                await expect(
                    time.locator(`option[value="${slotValue}"]`)
                ).toHaveCount(1)

                await time.selectOption(slotValue)

                await expect(time).toHaveValue(slotValue)

                // Do not submit another appointment.
                await page.keyboard.press("Escape")
                await expect(dialog).toBeHidden()
            })
        } finally {
            // Best-effort cleanup if a failure occurs after booking.
            // Only cancel the appointment created by this test.
            if (appointmentId && appointmentStart && !cancelled) {
                try {
                    await page.goto("/rider/appointments")

                    await expect(
                        page.getByText(/Loading appointments/)
                    ).toBeHidden()

                    const activeRow = appointmentRow("Pending").or(
                        appointmentRow("Approved")
                    )

                    if (await activeRow.count() === 1) {
                        await activeRow.getByRole("button", {
                            name: /^View details/,
                        }).click()

                        const dialog = page.getByRole("dialog")

                        await expect(
                            dialog.getByText(notes, {
                                exact: true,
                            })
                        ).toBeVisible()

                        await dialog.getByRole("button", {
                            name: "Cancel appointment",
                            exact: true,
                        }).click()

                        await page.getByRole("alertdialog")
                            .getByRole("button", {
                                name: "Cancel appointment",
                                exact: true,
                            }).click()

                        await expect(
                            page.getByText(
                                `Your appointment at ${shopName} was cancelled.`,
                                { exact: true }
                            )
                        ).toBeVisible()
                    }
                } catch (cleanupError) {
                    console.warn(
                        `Appointment cleanup failed: ${notes}`,
                        cleanupError
                    )
                }
            }

            if (workshopContext) {
                await workshopContext.close()
            }
        }
    })
})
