
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
    render,
    screen,
    within,
    act,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"

import BookingPanel from "@/components/mechanics/BookingPanel"
import { api } from "@/api/client"
import {
    Dialog,
    DialogContent,
} from "@/components/ui/dialog"
import {
    formatDay,
    formatTime,
} from "@/lib/datetime"
import { formatServicePrice } from "@/lib/shops"

// --------------------------------------------------
// API mocks
// --------------------------------------------------

vi.mock("@/api/client", async (importOriginal) => {
    const actual = await importOriginal()

    return {
        ...actual,
        api: {
            ...actual.api,
            get: vi.fn(),
            post: vi.fn(),
        },
    }
})

// --------------------------------------------------
// Test data
// --------------------------------------------------

const shop = {
    id: 201,
    business_name: "Precision Motorcycle Repair",
}

const motorcycles = [
    {
        id: 101,
        year: 2024,
        make: "Harley-Davidson",
        model: "Street Glide",
        mileage: 12500,
    },
    {
        id: 102,
        year: 2023,
        make: "Honda",
        model: "Rebel",
        mileage: 5000,
    },
]

const services = [
    {
        id: 301,
        name: "Oil Change",
        price: 89.99,
    },
    {
        id: 302,
        name: "Brake Service",
        price: 150,
    },
]

// Generate local daytime slots and convert them to UTC.
// This keeps the two appointment days distinct regardless
// of the computer's local time zone.

function localTime(day, hour, minute = 0) {
    return new Date(
        2026,
        11,
        day,
        hour,
        minute
    ).toISOString()
}

const slots = [
    {
        id: 501,
        start_time: localTime(5, 9),
        end_time: localTime(5, 10),
    },
    {
        id: 502,
        start_time: localTime(5, 13),
        end_time: localTime(5, 14),
    },
    {
        id: 503,
        start_time: localTime(6, 10),
        end_time: localTime(6, 11),
    },
    {
        id: 504,
        start_time: localTime(6, 14),
        end_time: localTime(6, 15),
    },
]

const savedAppointment = {
    id: 601,
    shop_id: 201,
    motorcycle_id: 101,
    service_id: 301,
    availability_id: 501,
    status: "pending",
}

const conflictError = {
    response: {
        status: 409,
        data: {
            detail: "This time slot is no longer available.",
        },
    },
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function deferred() {
    let resolve
    let reject

    const promise = new Promise((res, rej) => {
        resolve = res
        reject = rej
    })

    return { promise, resolve, reject }
}

function mockLoad({
    bikes = motorcycles,
    shopServices = services,
    availability = slots,
} = {}) {
    api.get.mockImplementation(async (url) => {
        if (url === "/motorcycles") {
            return { data: bikes }
        }

        if (url === `/shops/${shop.id}/services`) {
            return { data: shopServices }
        }

        if (url === `/shops/${shop.id}/availability`) {
            return { data: availability }
        }

        throw new Error(`Unexpected GET: ${url}`)
    })
}

function renderPanel(item = shop) {
    const onBack = vi.fn()
    const onBooked = vi.fn()

    const result = render(
        <MemoryRouter>
            <Dialog open={true}>
                <DialogContent>
                    <BookingPanel
                        shop={item}
                        onBack={onBack}
                        onBooked={onBooked}
                    />
                </DialogContent>
            </Dialog>
        </MemoryRouter>
    )

    return {
        ...result,
        onBack,
        onBooked,
    }
}

async function renderReady() {
    const result = renderPanel()

    await screen.findByRole("button", {
        name: "Send appointment request",
    })

    return result
}

function motorcycleInput() {
    return screen.getByLabelText(/^Motorcycle/i)
}

function serviceInput() {
    return screen.getByLabelText(/^Service/i)
}

function dateInput() {
    return screen.getByLabelText(/^Date/i)
}

function timeInput() {
    return screen.getByLabelText(/^Time/i)
}

function notesInput() {
    return screen.getByLabelText(
        /What should the mechanic know/i
    )
}

function submitButton() {
    return screen.getByRole("button", {
        name: "Send appointment request",
    })
}

function secondDayValue() {
    return dateInput().options[1].value
}

async function submitBooking(user) {
    await user.click(submitButton())
}

// --------------------------------------------------
// Reset mocks
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()

    mockLoad()

    api.post.mockResolvedValue({
        data: savedAppointment,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("BookingPanel", () => {

    // --------------------------------------------------
    // Panel rendering and navigation - 4 tests
    // --------------------------------------------------

    it("displays the Appointment request eyebrow", async () => {
        await renderReady()

        expect(
            screen.getByText(
                "Appointment request",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays the selected workshop in the heading", async () => {
        await renderReady()

        expect(
            screen.getByRole("heading", {
                name: "Book Precision Motorcycle Repair",
            })
        ).toBeInTheDocument()
    })

    it("explains that the shop will confirm or decline the request", async () => {
        await renderReady()

        expect(
            screen.getByText(
                /They'll confirm or decline your request/i
            )
        ).toBeInTheDocument()
    })

    it("calls onBack when Back to profile is clicked", async () => {
        const user = userEvent.setup()

        const { onBack } = await renderReady()

        await user.click(
            screen.getByRole("button", {
                name: "Back to profile",
            })
        )

        expect(onBack).toHaveBeenCalledTimes(1)
        expect(api.post).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // Data loading and errors - 5 tests
    // --------------------------------------------------

    it("displays a loading message while retrieving booking data", async () => {
        const request = deferred()

        api.get.mockReturnValue(request.promise)

        renderPanel()

        expect(
            screen.getByRole("status")
        ).toHaveTextContent(
            /Loading open times/i
        )

        await act(async () => {
            request.resolve({ data: [] })
        })
    })

    it("retrieves the rider's motorcycles", async () => {
        await renderReady()

        expect(api.get).toHaveBeenCalledWith(
            "/motorcycles"
        )
    })

    it("retrieves the selected shop's services", async () => {
        await renderReady()

        expect(api.get).toHaveBeenCalledWith(
            "/shops/201/services"
        )
    })

    it("retrieves the selected shop's available time slots", async () => {
        await renderReady()

        expect(api.get).toHaveBeenCalledWith(
            "/shops/201/availability"
        )

        expect(api.get).toHaveBeenCalledTimes(3)
    })

    it("displays an error when booking data cannot be retrieved", async () => {
        api.get.mockRejectedValue({
            response: {
                status: 500,
                data: {
                    detail: "Unable to load booking data.",
                },
            },
        })

        renderPanel()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to load booking data."
        )

        expect(
            screen.queryByRole("button", {
                name: "Send appointment request",
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Empty data conditions - 4 tests
    // --------------------------------------------------

    it("explains that a motorcycle is required when the garage is empty", async () => {
        mockLoad({ bikes: [] })

        renderPanel()

        expect(
            await screen.findByText(
                /Appointments are booked for a motorcycle/i
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Send appointment request",
            })
        ).not.toBeInTheDocument()
    })

    it("provides a link to the rider's garage", async () => {
        mockLoad({ bikes: [] })

        renderPanel()

        expect(
            await screen.findByRole("link", {
                name: "Add one to your garage",
            })
        ).toHaveAttribute(
            "href",
            "/rider/garage"
        )
    })

    it("displays a message when the shop has no services", async () => {
        mockLoad({ shopServices: [] })

        renderPanel()

        expect(
            await screen.findByText(
                "This shop hasn't listed any services yet."
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Send appointment request",
            })
        ).not.toBeInTheDocument()
    })

    it("displays a message when the shop has no available time slots", async () => {
        mockLoad({ availability: [] })

        renderPanel()

        expect(
            await screen.findByText(
                "This shop has no open times right now. Please check back later."
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Send appointment request",
            })
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Form fields and defaults - 8 tests
    // --------------------------------------------------

    it("displays all available motorcycles", async () => {
        await renderReady()

        const options = within(
            motorcycleInput()
        ).getAllByRole("option")

        expect(options).toHaveLength(2)

        expect(options[0]).toHaveTextContent(
            "2024 Harley-Davidson Street Glide"
        )

        expect(options[1]).toHaveTextContent(
            "2023 Honda Rebel"
        )
    })

    it("selects the first motorcycle by default", async () => {
        await renderReady()

        expect(
            motorcycleInput()
        ).toHaveValue("101")
    })

    it("allows a different motorcycle to be selected", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            motorcycleInput(),
            "102"
        )

        expect(
            motorcycleInput()
        ).toHaveValue("102")
    })

    it("displays all services with their formatted prices", async () => {
        await renderReady()

        const options = within(
            serviceInput()
        ).getAllByRole("option")

        expect(options).toHaveLength(2)

        expect(options[0]).toHaveTextContent(
            "Oil Change"
        )

        expect(options[0]).toHaveTextContent(
            formatServicePrice(services[0])
        )

        expect(options[1]).toHaveTextContent(
            "Brake Service"
        )

        expect(options[1]).toHaveTextContent(
            formatServicePrice(services[1])
        )
    })

    it("selects the first service by default", async () => {
        await renderReady()

        expect(
            serviceInput()
        ).toHaveValue("301")
    })

    it("allows a different service to be selected", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            serviceInput(),
            "302"
        )

        expect(
            serviceInput()
        ).toHaveValue("302")
    })

    it("marks all four booking selections as required", async () => {
        await renderReady()

        expect(motorcycleInput()).toBeRequired()
        expect(serviceInput()).toBeRequired()
        expect(dateInput()).toBeRequired()
        expect(timeInput()).toBeRequired()
    })

    it("provides an empty optional notes field", async () => {
        await renderReady()

        expect(notesInput()).toHaveValue("")
        expect(notesInput()).not.toBeRequired()

        expect(notesInput()).toHaveAttribute(
            "placeholder",
            "Describe the issue, symptoms, or work you need."
        )
    })

    // --------------------------------------------------
    // Date and time selection - 5 tests
    // --------------------------------------------------

    it("groups available time slots into two local dates", async () => {
        await renderReady()

        const options = within(
            dateInput()
        ).getAllByRole("option")

        expect(options).toHaveLength(2)

        expect(options[0]).toHaveTextContent(
            formatDay(slots[0].start_time)
        )

        expect(options[1]).toHaveTextContent(
            formatDay(slots[2].start_time)
        )
    })

    it("selects the first available day and time by default", async () => {
        await renderReady()

        expect(dateInput()).toHaveValue(
            dateInput().options[0].value
        )

        expect(timeInput()).toHaveValue("501")
    })

    it("displays only the selected day's available times", async () => {
        await renderReady()

        const options = within(
            timeInput()
        ).getAllByRole("option")

        expect(options).toHaveLength(2)

        expect(
            options.map((option) => option.value)
        ).toEqual(["501", "502"])

        expect(options[0]).toHaveTextContent(
            formatTime(slots[0].start_time)
        )

        expect(options[0]).toHaveTextContent(
            formatTime(slots[0].end_time)
        )
    })

    it("updates the available times when a different date is selected", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            dateInput(),
            secondDayValue()
        )

        const options = within(
            timeInput()
        ).getAllByRole("option")

        expect(
            options.map((option) => option.value)
        ).toEqual(["503", "504"])

        expect(timeInput()).toHaveValue("503")
    })

    it("resets the selected time to the first slot when changing dates", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            timeInput(),
            "502"
        )

        expect(timeInput()).toHaveValue("502")

        await user.selectOptions(
            dateInput(),
            secondDayValue()
        )

        expect(timeInput()).toHaveValue("503")

        await user.selectOptions(
            timeInput(),
            "504"
        )

        expect(timeInput()).toHaveValue("504")

        await user.selectOptions(
            dateInput(),
            dateInput().options[0].value
        )

        expect(timeInput()).toHaveValue("501")
    })

    // --------------------------------------------------
    // Booking submission and payload - 7 tests
    // --------------------------------------------------

    it("submits the default booking to the appointments endpoint", async () => {
        const user = userEvent.setup()

        await renderReady()
        await submitBooking(user)

        expect(api.post).toHaveBeenCalledWith(
            "/appointments",
            {
                shop_id: 201,
                motorcycle_id: 101,
                service_id: 301,
                availability_id: 501,
            }
        )
    })

    it("submits the selected motorcycle and service", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            motorcycleInput(),
            "102"
        )

        await user.selectOptions(
            serviceInput(),
            "302"
        )

        await submitBooking(user)

        expect(api.post).toHaveBeenCalledWith(
            "/appointments",
            {
                shop_id: 201,
                motorcycle_id: 102,
                service_id: 302,
                availability_id: 501,
            }
        )
    })

    it("submits the selected availability slot ID", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.selectOptions(
            dateInput(),
            secondDayValue()
        )

        await user.selectOptions(
            timeInput(),
            "504"
        )

        await submitBooking(user)

        expect(api.post).toHaveBeenCalledWith(
            "/appointments",
            {
                shop_id: 201,
                motorcycle_id: 101,
                service_id: 301,
                availability_id: 504,
            }
        )
    })

    it("includes optional rider notes in the request", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.type(
            notesInput(),
            "Please inspect the front brakes."
        )

        await submitBooking(user)

        expect(api.post).toHaveBeenCalledWith(
            "/appointments",
            {
                shop_id: 201,
                motorcycle_id: 101,
                service_id: 301,
                availability_id: 501,
                notes: "Please inspect the front brakes.",
            }
        )
    })

    it("trims leading and trailing whitespace from notes", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.type(
            notesInput(),
            "   Check the oil filter.   "
        )

        await submitBooking(user)

        expect(api.post).toHaveBeenCalledWith(
            "/appointments",
            {
                shop_id: 201,
                motorcycle_id: 101,
                service_id: 301,
                availability_id: 501,
                notes: "Check the oil filter.",
            }
        )
    })

    it("omits whitespace-only notes from the request", async () => {
        const user = userEvent.setup()

        await renderReady()

        await user.type(notesInput(), "   ")

        await submitBooking(user)

        expect(api.post).toHaveBeenCalledWith(
            "/appointments",
            {
                shop_id: 201,
                motorcycle_id: 101,
                service_id: 301,
                availability_id: 501,
            }
        )
    })

    it("passes the saved appointment to onBooked after successful submission", async () => {
        const user = userEvent.setup()

        const { onBooked } = await renderReady()

        expect(onBooked).not.toHaveBeenCalled()

        await submitBooking(user)

        expect(onBooked).toHaveBeenCalledWith(
            savedAppointment
        )

        expect(onBooked).toHaveBeenCalledTimes(1)
    })

    // --------------------------------------------------
    // Pending submission - 3 tests
    // --------------------------------------------------

    it("displays Sending while the appointment request is pending", async () => {
        const user = userEvent.setup()
        const request = deferred()

        api.post.mockReturnValue(request.promise)

        await renderReady()
        await submitBooking(user)

        expect(
            screen.getByRole("button", {
                name: /^Sending/i,
            })
        ).toBeInTheDocument()

        await act(async () => {
            request.resolve({
                data: savedAppointment,
            })
        })
    })

    it("disables the submit button while sending", async () => {
        const user = userEvent.setup()
        const request = deferred()

        api.post.mockReturnValue(request.promise)

        await renderReady()
        await submitBooking(user)

        expect(
            screen.getByRole("button", {
                name: /^Sending/i,
            })
        ).toBeDisabled()

        await act(async () => {
            request.resolve({
                data: savedAppointment,
            })
        })
    })

    it("prevents duplicate submissions through the disabled button", async () => {
        const user = userEvent.setup()
        const request = deferred()

        api.post.mockReturnValue(request.promise)

        const { onBooked } = await renderReady()

        await submitBooking(user)

        await user.click(
            screen.getByRole("button", {
                name: /^Sending/i,
            })
        )

        expect(api.post).toHaveBeenCalledTimes(1)
        expect(onBooked).not.toHaveBeenCalled()

        await act(async () => {
            request.resolve({
                data: savedAppointment,
            })
        })

        expect(onBooked).toHaveBeenCalledTimes(1)
    })

    // --------------------------------------------------
    // Error handling and retry - 4 tests
    // --------------------------------------------------

    it("displays a conflict error when the selected slot is no longer available", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValue(conflictError)

        const { onBooked } = await renderReady()

        await submitBooking(user)

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "This time slot is no longer available."
        )

        expect(onBooked).not.toHaveBeenCalled()
    })

    it("preserves the selected motorcycle, service, time and notes after failure", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValue(conflictError)

        await renderReady()

        await user.selectOptions(
            motorcycleInput(),
            "102"
        )

        await user.selectOptions(
            serviceInput(),
            "302"
        )

        const selectedDay = secondDayValue()

        await user.selectOptions(
            dateInput(),
            selectedDay
        )

        await user.selectOptions(
            timeInput(),
            "504"
        )

        await user.type(
            notesInput(),
            "Check the brakes."
        )

        await submitBooking(user)

        await screen.findByRole("alert")

        expect(motorcycleInput()).toHaveValue("102")
        expect(serviceInput()).toHaveValue("302")
        expect(dateInput()).toHaveValue(selectedDay)
        expect(timeInput()).toHaveValue("504")

        expect(notesInput()).toHaveValue(
            "Check the brakes."
        )

        expect(submitButton()).toBeEnabled()
    })

    it("allows the rider to select another time and retry successfully", async () => {
        const user = userEvent.setup()

        api.post
            .mockRejectedValueOnce(conflictError)
            .mockResolvedValueOnce({
                data: {
                    ...savedAppointment,
                    availability_id: 502,
                },
            })

        const { onBooked } = await renderReady()

        await submitBooking(user)

        await screen.findByRole("alert")

        await user.selectOptions(
            timeInput(),
            "502"
        )

        await submitBooking(user)

        expect(api.post).toHaveBeenCalledTimes(2)

        expect(api.post).toHaveBeenLastCalledWith(
            "/appointments",
            {
                shop_id: 201,
                motorcycle_id: 101,
                service_id: 301,
                availability_id: 502,
            }
        )

        expect(onBooked).toHaveBeenCalledWith({
            ...savedAppointment,
            availability_id: 502,
        })

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("displays a connection error when the server cannot be reached", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValue(
            new Error("Network Error")
        )

        const { onBooked } = await renderReady()

        await submitBooking(user)

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Can't reach the RideHub server. Check that the backend is running."
        )

        expect(submitButton()).toBeEnabled()
        expect(onBooked).not.toHaveBeenCalled()
    })
})
