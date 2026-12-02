
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest"

import {
    render,
    screen,
    within,
    waitFor,
} from "@testing-library/react"

import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"

import ConversationView from "@/components/messages/ConversationView"
import { api } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { dayLabel } from "@/lib/messages"
import { formatTime } from "@/lib/datetime"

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
            put: vi.fn(),
        },
    }
})

vi.mock("@/api/fetchAllPages", () => ({
    fetchAllPages: vi.fn(),
}))

// --------------------------------------------------
// Test data
// --------------------------------------------------

const MY_ID = 501

const jordan = {
    id: 601,
    display_name: "Jordan Miller",
    role: "rider",
}

const shop = {
    id: 602,
    display_name: "RideHub Performance",
    role: "shop",
}

const listing = {
    id: 701,
    title: "Harley-Davidson Touring Exhaust",
}

const olderMessage = {
    id: 101,
    sender_id: jordan.id,
    recipient_id: MY_ID,
    content: "Is the exhaust available?",
    created_at: "2026-11-30T18:00:00Z",
    is_read: true,
    listing_id: null,
}

const newerMessage = {
    id: 102,
    sender_id: MY_ID,
    recipient_id: jordan.id,
    content: "Yes, it is still available.",
    created_at: "2026-12-01T18:00:00Z",
    is_read: true,
    listing_id: null,
}

const unreadMessage = {
    ...olderMessage,
    id: 103,
    is_read: false,
    content: "Can I collect it tomorrow?",
}

const sentMessage = {
    id: 104,
    sender_id: MY_ID,
    recipient_id: jordan.id,
    content: "Hello Jordan!",
    created_at: "2026-12-02T18:00:00Z",
    is_read: false,
    listing_id: null,
}

const listingMessage = {
    ...olderMessage,
    listing_id: listing.id,
}

const appointment = {
    id: 801,
    status: "confirmed",
    date: "2026-12-05",
    time: "14:00:00",
    rider: {
        id: 901,
        user_id: MY_ID,
        display_name: "Giorgi",
    },
    shop: {
        id: 902,
        user_id: shop.id,
        business_name: shop.display_name,
    },
    service: {
        id: 903,
        name: "Oil Change",
    },
}

const apiError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to load messages.",
        },
    },
}

const sendError = {
    response: {
        status: 400,
        data: {
            detail: "Unable to send message.",
        },
    },
}

const onSent = vi.fn()
const onRead = vi.fn()
const onBack = vi.fn()

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function mockMessages(messages, appointments = []) {
    fetchAllPages.mockImplementation(
        async (path) => {
            if (path === "/messages") {
                return messages
            }

            if (path === "/appointments/me") {
                return appointments
            }

            return []
        }
    )
}

function renderView(overrides = {}) {
    const user = userEvent.setup()

    let props = {
        myId: MY_ID,
        myRole: "rider",
        other: jordan,
        starterListing: null,
        tick: 0,
        onSent,
        onRead,
        onBack,
        ...overrides,
    }

    const result = render(
        <MemoryRouter>
            <ConversationView {...props} />
        </MemoryRouter>
    )

    function update(changes) {
        props = {
            ...props,
            ...changes,
        }

        result.rerender(
            <MemoryRouter>
                <ConversationView {...props} />
            </MemoryRouter>
        )
    }

    return {
        ...result,
        user,
        update,
    }
}

function conversationLog() {
    return screen.getByRole("log")
}

function messageInput() {
    return screen.getByRole("textbox", {
        name: "Write a message",
    })
}

function sendButton() {
    return screen.getByRole("button", {
        name: "Send message",
    })
}

function messageBubble(content) {
    return within(conversationLog()).getByText(
        content,
        { exact: true }
    )
}

async function sendText(user, content) {
    await user.type(messageInput(), content)
    await user.click(sendButton())
}

beforeEach(() => {
    vi.resetAllMocks()

    mockMessages([
        newerMessage,
        olderMessage,
    ])

    api.get.mockResolvedValue({
        data: listing,
    })

    api.put.mockResolvedValue({
        data: {},
    })

    api.post.mockResolvedValue({
        data: sentMessage,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("ConversationView", () => {

    // --------------------------------------------------
    // Rendering and navigation - 6 tests
    // --------------------------------------------------

    it("renders the conversation participant name", async () => {
        renderView()

        expect(
            screen.getByRole("heading", {
                name: jordan.display_name,
            })
        ).toBeInTheDocument()

        await screen.findByText(olderMessage.content)
    })

    it("identifies a rider participant", async () => {
        renderView()

        expect(
            screen.getByText("Rider", {
                exact: true,
            })
        ).toBeInTheDocument()

        await screen.findByText(olderMessage.content)
    })

    it("identifies a workshop participant", async () => {
        renderView({
            other: shop,
        })

        expect(
            screen.getByText("Mechanic shop")
        ).toBeInTheDocument()

        await screen.findByText(olderMessage.content)
    })

    it("renders an accessible conversation log", async () => {
        renderView()

        expect(
            screen.getByRole("log", {
                name: `Conversation with ${jordan.display_name}`,
            })
        ).toBeInTheDocument()

        await screen.findByText(olderMessage.content)
    })

    it("renders the actual message composer", async () => {
        renderView()

        expect(messageInput()).toBeInTheDocument()
        expect(sendButton()).toBeDisabled()

        await screen.findByText(olderMessage.content)
    })

    it("calls onBack when returning to conversations", async () => {
        const { user } = renderView()

        await screen.findByText(olderMessage.content)

        await user.click(
            screen.getByRole("button", {
                name: "Back to conversations",
            })
        )

        expect(onBack).toHaveBeenCalledTimes(1)
    })

    // --------------------------------------------------
    // Message retrieval and refresh - 8 tests
    // --------------------------------------------------

    it("retrieves messages for the selected participant", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        expect(fetchAllPages).toHaveBeenCalledWith(
            "/messages",
            {
                other_user_id: jordan.id,
            }
        )
    })

    it("displays a loading state while retrieving messages", async () => {
        let resolveRequest

        fetchAllPages.mockImplementationOnce(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        renderView()

        expect(
            screen.getByRole("status")
        ).toHaveTextContent(/Loading messages/i)

        resolveRequest([olderMessage])

        expect(
            await screen.findByText(
                olderMessage.content
            )
        ).toBeInTheDocument()
    })

    it("displays empty conversation guidance", async () => {
        mockMessages([])

        renderView()

        expect(
            await screen.findByText(
                "No messages yet. Say hello!"
            )
        ).toBeInTheDocument()
    })

    it("displays an error when initial retrieval fails", async () => {
        fetchAllPages.mockRejectedValueOnce(apiError)

        renderView()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to load messages."
        )
    })

    it("removes the loading indicator after successful retrieval", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        expect(
            screen.queryByText(/Loading messages/i)
        ).not.toBeInTheDocument()
    })

    it("reloads messages when the refresh tick changes", async () => {
        const { update } = renderView()

        await screen.findByText(olderMessage.content)

        update({ tick: 1 })

        await waitFor(() => {
            expect(
                fetchAllPages
            ).toHaveBeenCalledTimes(2)
        })
    })

    it("displays newly received messages after a refresh", async () => {
        const { update } = renderView()

        await screen.findByText(olderMessage.content)

        mockMessages([
            unreadMessage,
            newerMessage,
            olderMessage,
        ])

        update({ tick: 1 })

        expect(
            await screen.findByText(
                unreadMessage.content
            )
        ).toBeInTheDocument()

        expect(
            messageBubble(olderMessage.content)
        ).toBeInTheDocument()
    })

    it("preserves existing messages when a background refresh fails", async () => {
        const { update } = renderView()

        await screen.findByText(olderMessage.content)

        fetchAllPages.mockRejectedValueOnce(apiError)

        update({ tick: 1 })

        await waitFor(() => {
            expect(
                fetchAllPages
            ).toHaveBeenCalledTimes(2)
        })

        expect(
            messageBubble(olderMessage.content)
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Message display - 7 tests
    // --------------------------------------------------

    it("displays messages oldest first", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        const rows = within(
            conversationLog()
        ).getAllByRole("listitem")

        expect(rows[0]).toHaveTextContent(
            olderMessage.content
        )

        expect(rows[1]).toHaveTextContent(
            newerMessage.content
        )
    })

    it("aligns incoming messages to the left", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        expect(
            messageBubble(olderMessage.content)
        ).toHaveClass("justify-self-start")
    })

    it("aligns outgoing messages to the right", async () => {
        renderView()

        await screen.findByText(newerMessage.content)

        expect(
            messageBubble(newerMessage.content)
        ).toHaveClass("justify-self-end")
    })

    it("includes accessible sender identification", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        expect(
            within(
                messageBubble(olderMessage.content)
            ).getByText(`${jordan.display_name}:`)
        ).toBeInTheDocument()

        expect(
            within(
                messageBubble(newerMessage.content)
            ).getByText("You:")
        ).toBeInTheDocument()
    })

    it("displays message timestamps with datetime attributes", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        const times = conversationLog().querySelectorAll(
            "time"
        )

        expect(times).toHaveLength(2)

        expect(times[0]).toHaveAttribute(
            "datetime",
            olderMessage.created_at
        )

        expect(times[0]).toHaveTextContent(
            formatTime(olderMessage.created_at)
        )

        expect(times[1]).toHaveAttribute(
            "datetime",
            newerMessage.created_at
        )
    })

    it("displays a day divider when the message date changes", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        expect(
            within(conversationLog()).getByText(
                dayLabel(olderMessage.created_at),
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            within(conversationLog()).getByText(
                dayLabel(newerMessage.created_at),
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays only one day divider for messages on the same day", async () => {
        const first = {
            ...olderMessage,
            created_at: new Date(
                2026, 11, 1, 10, 0
            ).toISOString(),
        }

        const second = {
            ...newerMessage,
            created_at: new Date(
                2026, 11, 1, 11, 0
            ).toISOString(),
        }

        mockMessages([second, first])

        renderView()

        await screen.findByText(first.content)

        expect(
            within(conversationLog()).getAllByText(
                dayLabel(first.created_at),
                { exact: true }
            )
        ).toHaveLength(1)
    })

    // --------------------------------------------------
    // Read receipts - 5 tests
    // --------------------------------------------------

    it("marks unread incoming messages as read", async () => {
        mockMessages([unreadMessage])

        renderView()

        await waitFor(() => {
            expect(api.put).toHaveBeenCalledWith(
                "/messages/read",
                {
                    other_user_id: jordan.id,
                }
            )
        })
    })

    it("notifies the parent after marking messages as read", async () => {
        mockMessages([unreadMessage])

        renderView()

        await waitFor(() => {
            expect(onRead).toHaveBeenCalledWith(
                jordan.id
            )
        })

        expect(onRead).toHaveBeenCalledTimes(1)
    })

    it("does not send a read request for already-read messages", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        expect(api.put).not.toHaveBeenCalled()
        expect(onRead).not.toHaveBeenCalled()
    })

    it("does not mark outgoing unread messages as incoming read messages", async () => {
        mockMessages([
            {
                ...newerMessage,
                is_read: false,
            },
        ])

        renderView()

        await screen.findByText(newerMessage.content)

        expect(api.put).not.toHaveBeenCalled()
        expect(onRead).not.toHaveBeenCalled()
    })

    it("keeps the conversation usable when marking messages as read fails", async () => {
        mockMessages([unreadMessage])

        api.put.mockRejectedValueOnce(apiError)

        const { user } = renderView()

        await screen.findByText(unreadMessage.content)

        await user.type(
            messageInput(),
            "Hello!"
        )

        expect(onRead).not.toHaveBeenCalled()

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()

        expect(sendButton()).toBeEnabled()
    })

    // --------------------------------------------------
    // Marketplace listing integration - 7 tests
    // --------------------------------------------------

    it("retrieves the title of a referenced marketplace listing", async () => {
        mockMessages([listingMessage])

        renderView()

        await screen.findByText(
            listingMessage.content
        )

        expect(api.get).toHaveBeenCalledWith(
            `/marketplace/${listing.id}`
        )
    })

    it("displays the referenced marketplace listing title", async () => {
        mockMessages([listingMessage])

        renderView()

        expect(
            await screen.findByText(
                `About: ${listing.title}`,
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("retrieves a shared listing title only once per load", async () => {
        mockMessages([
            {
                ...newerMessage,
                listing_id: listing.id,
            },
            listingMessage,
        ])

        renderView()

        await screen.findByText(
            listingMessage.content
        )

        expect(api.get).toHaveBeenCalledTimes(1)

        expect(
            screen.getAllByText(
                `About: ${listing.title}`,
                { exact: true }
            )
        ).toHaveLength(2)
    })

    it("reuses cached listing titles during conversation refreshes", async () => {
        mockMessages([listingMessage])

        const { update } = renderView()

        await screen.findByText(
            `About: ${listing.title}`
        )

        update({ tick: 1 })

        await waitFor(() => {
            expect(
                fetchAllPages
            ).toHaveBeenCalledTimes(2)
        })

        expect(api.get).toHaveBeenCalledTimes(1)
    })

    it("displays a fallback when a referenced listing cannot be retrieved", async () => {
        mockMessages([listingMessage])

        api.get.mockRejectedValueOnce({
            response: {
                status: 404,
                data: {
                    detail: "Listing not found.",
                },
            },
        })

        renderView()

        expect(
            await screen.findByText(
                "About: a marketplace listing"
            )
        ).toBeInTheDocument()

        expect(
            messageBubble(listingMessage.content)
        ).toBeInTheDocument()
    })

    it("displays a starter listing in the message composer", async () => {
        renderView({
            starterListing: listing,
        })

        await screen.findByText(olderMessage.content)

        expect(
            screen.getByText(
                listing.title,
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            screen.getByRole("button", {
                name: "Don't attach this listing",
            })
        ).toBeInTheDocument()
    })

    it("allows the starter listing attachment to be removed", async () => {
        const { user } = renderView({
            starterListing: listing,
        })

        await screen.findByText(olderMessage.content)

        await user.click(
            screen.getByRole("button", {
                name: "Don't attach this listing",
            })
        )

        expect(
            screen.queryByText(
                listing.title,
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Message submission - 7 tests
    // --------------------------------------------------

    it("posts the message content and recipient ID", async () => {
        const { user } = renderView()

        await screen.findByText(olderMessage.content)

        await sendText(user, "Hello Jordan!")

        expect(api.post).toHaveBeenCalledWith(
            "/messages",
            {
                recipient_id: jordan.id,
                content: "Hello Jordan!",
            }
        )
    })

    it("appends the returned message to the conversation", async () => {
        const { user } = renderView()

        await screen.findByText(olderMessage.content)

        await sendText(user, "Hello Jordan!")

        expect(
            await screen.findByText(
                sentMessage.content
            )
        ).toBeInTheDocument()

        const rows = within(
            conversationLog()
        ).getAllByRole("listitem")

        expect(rows).toHaveLength(3)

        expect(rows[2]).toHaveTextContent(
            sentMessage.content
        )
    })

    it("notifies the parent after successful message submission", async () => {
        const { user } = renderView()

        await screen.findByText(olderMessage.content)

        await sendText(user, "Hello Jordan!")

        await waitFor(() => {
            expect(onSent).toHaveBeenCalledWith(
                sentMessage
            )
        })

        expect(onSent).toHaveBeenCalledTimes(1)
    })

    it("includes the marketplace listing ID when sending an attached message", async () => {
        api.post.mockResolvedValueOnce({
            data: {
                ...sentMessage,
                listing_id: listing.id,
            },
        })

        const { user } = renderView({
            starterListing: listing,
        })

        await screen.findByText(olderMessage.content)

        await sendText(user, "Hello Jordan!")

        expect(api.post).toHaveBeenCalledWith(
            "/messages",
            {
                recipient_id: jordan.id,
                content: "Hello Jordan!",
                listing_id: listing.id,
            }
        )
    })

    it("clears the attachment after sending and displays its title in the conversation", async () => {
        api.post.mockResolvedValueOnce({
            data: {
                ...sentMessage,
                listing_id: listing.id,
            },
        })

        const { user } = renderView({
            starterListing: listing,
        })

        await screen.findByText(olderMessage.content)

        await sendText(user, "Hello Jordan!")

        expect(
            await within(conversationLog()).findByText(
                `About: ${listing.title}`
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Don't attach this listing",
            })
        ).not.toBeInTheDocument()

        expect(api.get).not.toHaveBeenCalled()
    })

    it("omits the listing ID when the attachment was removed before sending", async () => {
        const { user } = renderView({
            starterListing: listing,
        })

        await screen.findByText(olderMessage.content)

        await user.click(
            screen.getByRole("button", {
                name: "Don't attach this listing",
            })
        )

        await sendText(user, "Hello Jordan!")

        expect(api.post).toHaveBeenCalledWith(
            "/messages",
            {
                recipient_id: jordan.id,
                content: "Hello Jordan!",
            }
        )
    })

    it("preserves the message and attachment when submission fails", async () => {
        api.post.mockRejectedValueOnce(sendError)

        const { user } = renderView({
            starterListing: listing,
        })

        await screen.findByText(olderMessage.content)

        await sendText(user, "Hello Jordan!")

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to send message."
        )

        expect(messageInput()).toHaveValue(
            "Hello Jordan!"
        )

        expect(
            screen.getByRole("button", {
                name: "Don't attach this listing",
            })
        ).toBeInTheDocument()

        expect(onSent).not.toHaveBeenCalled()

        expect(
            within(conversationLog()).queryByText(
                sentMessage.content
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Appointment integration - 10 tests
    // --------------------------------------------------

    it("does not retrieve appointments between participants with the same role", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        expect(fetchAllPages).not.toHaveBeenCalledWith(
            "/appointments/me"
        )
    })

    it("retrieves appointments between a rider and workshop", async () => {
        renderView({
            other: shop,
        })

        await screen.findByText(olderMessage.content)

        expect(fetchAllPages).toHaveBeenCalledWith(
            "/appointments/me"
        )
    })

    it("displays the mechanic booking link for riders messaging workshops", async () => {
        renderView({
            other: shop,
        })

        expect(
            screen.getByRole("link", {
                name: /Book on Find a Mechanic/i,
            })
        ).toHaveAttribute(
            "href",
            "/mechanics"
        )

        await screen.findByText(olderMessage.content)
    })

    it("does not display the mechanic booking link between riders", async () => {
        renderView()

        await screen.findByText(olderMessage.content)

        expect(
            screen.queryByRole("link", {
                name: /Book on Find a Mechanic/i,
            })
        ).not.toBeInTheDocument()
    })

    it("displays a shared active appointment and links to rider appointments", async () => {
        mockMessages([], [appointment])

        renderView({
            other: shop,
        })

        const link = await screen.findByRole(
            "link",
            {
                name: /Appointment.*Oil Change/i,
            }
        )

        expect(link).toHaveAttribute(
            "href",
            "/rider/appointments"
        )

        expect(
            within(link).getByText("Approved")
        ).toBeInTheDocument()
    })

    it("does not display completed appointments in the banner", async () => {
        mockMessages([], [
            {
                ...appointment,
                status: "completed",
            },
        ])

        renderView({
            other: shop,
        })

        await screen.findByText(
            "No messages yet. Say hello!"
        )

        expect(
            screen.queryByText("Appointment", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("does not display appointments belonging to another workshop", async () => {
        mockMessages([], [
            {
                ...appointment,
                shop: {
                    ...appointment.shop,
                    user_id: 999,
                },
            },
        ])

        renderView({
            other: shop,
        })

        await screen.findByText(
            "No messages yet. Say hello!"
        )

        expect(
            screen.queryByText("Appointment", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })

    it("links pending appointments to workshop booking requests", async () => {
        mockMessages([], [
            {
                ...appointment,
                status: "pending",
                rider: {
                    ...appointment.rider,
                    user_id: jordan.id,
                },
                shop: {
                    ...appointment.shop,
                    user_id: MY_ID,
                },
            },
        ])

        renderView({
            myRole: "shop",
            other: jordan,
        })

        const link = await screen.findByRole(
            "link",
            {
                name: /Appointment.*Oil Change/i,
            }
        )

        expect(link).toHaveAttribute(
            "href",
            "/workshop/bookings"
        )

        expect(
            within(link).getByText("Pending")
        ).toBeInTheDocument()
    })

    it("links confirmed appointments to the workshop schedule", async () => {
        mockMessages([], [
            {
                ...appointment,
                rider: {
                    ...appointment.rider,
                    user_id: jordan.id,
                },
                shop: {
                    ...appointment.shop,
                    user_id: MY_ID,
                },
            },
        ])

        renderView({
            myRole: "shop",
            other: jordan,
        })

        const link = await screen.findByRole(
            "link",
            {
                name: /Appointment.*Oil Change/i,
            }
        )

        expect(link).toHaveAttribute(
            "href",
            "/workshop/schedule"
        )
    })

    it("keeps messaging available when appointment retrieval fails", async () => {
        fetchAllPages.mockImplementation(
            async (path) => {
                if (path === "/appointments/me") {
                    throw apiError
                }

                return [olderMessage]
            }
        )

        const { user } = renderView({
            other: shop,
        })

        await screen.findByText(olderMessage.content)

        await user.type(
            messageInput(),
            "Hello!"
        )

        expect(sendButton()).toBeEnabled()

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()

        expect(
            screen.queryByText("Appointment", {
                exact: true,
            })
        ).not.toBeInTheDocument()
    })
})
