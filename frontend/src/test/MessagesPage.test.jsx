
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest"

import {
    act,
    render,
    screen,
    within,
    waitFor,
} from "@testing-library/react"

import userEvent from "@testing-library/user-event"

import {
    MemoryRouter,
    useLocation,
} from "react-router-dom"

import MessagesPage from "@/pages/shared/MessagesPage"
import { api } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { useAuth } from "@/auth/authContext"
import { MESSAGES_READ_EVENT } from "@/lib/messages"

// --------------------------------------------------
// Mocks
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

vi.mock("@/auth/authContext", () => ({
    useAuth: vi.fn(),
}))

// --------------------------------------------------
// Test data
// --------------------------------------------------

const me = {
    id: 501,
    display_name: "Giorgi",
    role: "rider",
}

const jordan = {
    id: 601,
    display_name: "Jordan Miller",
    role: "rider",
}

const alex = {
    id: 602,
    display_name: "Alex Morgan",
    role: "rider",
}

const shop = {
    id: 603,
    display_name: "RideHub Performance",
    role: "shop",
}

const taylor = {
    id: 604,
    display_name: "Taylor Smith",
    role: "rider",
}

const listing = {
    id: 701,
    title: "Harley-Davidson Touring Exhaust",
}

function makeMessage({
    id = 101,
    sender = jordan,
    recipient = me,
    content = "Is the exhaust available?",
    isRead = true,
    listingId = null,
    createdAt = "2026-12-02T12:00:00Z",
} = {}) {
    return {
        id,
        sender_id: sender.id,
        recipient_id: recipient.id,
        sender,
        recipient,
        content,
        is_read: isRead,
        listing_id: listingId,
        created_at: createdAt,
    }
}

const jordanMessage = makeMessage()

const alexMessage = makeMessage({
    id: 102,
    sender: me,
    recipient: alex,
    content: "Thanks for your help!",
    createdAt: "2026-12-01T18:00:00Z",
})

const shopMessage = makeMessage({
    id: 103,
    sender: shop,
    content: "Your motorcycle is ready.",
    createdAt: "2026-11-30T18:00:00Z",
})

const olderJordanMessage = makeMessage({
    id: 104,
    sender: me,
    recipient: jordan,
    content: "Hello Jordan!",
    createdAt: "2026-11-29T18:00:00Z",
})

const inboxMessages = [
    jordanMessage,
    alexMessage,
    shopMessage,
    olderJordanMessage,
]

const loadError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to load inbox.",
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

let serverMessages
let nextMessageId

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function LocationProbe() {
    const location = useLocation()

    return (
        <div data-testid="current-location">
            {location.pathname}{location.search}
        </div>
    )
}

function renderPage({
    path = "/messages",
    state = null,
} = {}) {
    const user = userEvent.setup()

    return {
        ...render(
            <MemoryRouter
                initialEntries={[
                    {
                        pathname: path.split("?")[0],
                        search: path.includes("?")
                            ? `?${path.split("?")[1]}`
                            : "",
                        state,
                    },
                ]}
            >
                <MessagesPage />
                <LocationProbe />
            </MemoryRouter>
        ),
        user,
    }
}

function conversationButton(person) {
    return screen.getByRole("button", {
        name: new RegExp(
            person.display_name,
            "i"
        ),
    })
}

function searchInput() {
    return screen.getByRole("searchbox", {
        name: "Search conversations",
    })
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

function conversationLog() {
    return screen.getByRole("log")
}

function currentLocation() {
    return screen.getByTestId(
        "current-location"
    )
}

async function waitForInbox() {
    await screen.findByRole("heading", {
        name: "Messages",
        level: 1,
    })
}

async function selectConversation(user, person) {
    await waitForInbox()

    await user.click(
        conversationButton(person)
    )

    await screen.findByRole("log", {
        name: `Conversation with ${person.display_name}`,
    })
}

async function sendText(user, content) {
    await user.type(
        messageInput(),
        content
    )

    await user.click(sendButton())
}

function inboxCalls() {
    return fetchAllPages.mock.calls.filter(
        ([path, params]) =>
            path === "/messages" &&
            params === undefined
    )
}

function conversationCalls(person) {
    return fetchAllPages.mock.calls.filter(
        ([path, params]) =>
            path === "/messages" &&
            params?.other_user_id === person.id
    )
}

function marketplaceState(person = taylor) {
    return {
        recipient: person,
        listing,
    }
}

beforeEach(() => {
    vi.resetAllMocks()

    serverMessages = inboxMessages.map(
        (message) => ({ ...message })
    )

    nextMessageId = 1000

    useAuth.mockReturnValue({
        user: me,
        status: "authenticated",
    })

    fetchAllPages.mockImplementation(
        async (path, params) => {
            if (path === "/appointments/me") {
                return []
            }

            if (path === "/messages") {
                if (params?.other_user_id != null) {
                    const otherId =
                        params.other_user_id

                    return serverMessages.filter(
                        (message) =>
                            (
                                message.sender_id === me.id &&
                                message.recipient_id === otherId
                            ) ||
                            (
                                message.sender_id === otherId &&
                                message.recipient_id === me.id
                            )
                    )
                }

                return [...serverMessages]
            }

            return []
        }
    )

    api.get.mockResolvedValue({
        data: listing,
    })

    api.put.mockImplementation(
        async (path, body) => {
            if (path === "/messages/read") {
                serverMessages = serverMessages.map(
                    (message) =>
                        message.sender_id === body.other_user_id &&
                        message.recipient_id === me.id
                            ? {
                                ...message,
                                is_read: true,
                            }
                            : message
                )
            }

            return {
                data: {},
            }
        }
    )

    api.post.mockImplementation(
        async (path, body) => {
            const recipient = [
                jordan,
                alex,
                shop,
                taylor,
            ].find(
                (person) =>
                    person.id === body.recipient_id
            )

            const message = makeMessage({
                id: nextMessageId++,
                sender: me,
                recipient,
                content: body.content,
                isRead: false,
                listingId: body.listing_id ?? null,
                createdAt: "2026-12-02T20:00:00Z",
            })

            serverMessages = [
                message,
                ...serverMessages,
            ]

            return {
                data: message,
            }
        }
    )
})

afterEach(() => {
    vi.useRealTimers()
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("MessagesPage", () => {

    // --------------------------------------------------
    // Inbox loading and recovery - 8 tests
    // --------------------------------------------------

    it("displays the initial inbox loading state", async () => {
        renderPage()

        expect(
            screen.getByRole("status")
        ).toHaveTextContent(/Loading messages/i)

        await waitForInbox()
    })

    it("retrieves the complete message inbox", async () => {
        renderPage()

        await waitForInbox()

        expect(fetchAllPages).toHaveBeenCalledWith(
            "/messages"
        )
    })

    it("renders the Messages heading after retrieval", async () => {
        renderPage()

        expect(
            await screen.findByRole("heading", {
                name: "Messages",
                level: 1,
            })
        ).toBeInTheDocument()
    })

    it("removes the loading indicator after retrieval", async () => {
        renderPage()

        await waitForInbox()

        expect(
            screen.queryByText(/Loading messages/i)
        ).not.toBeInTheDocument()
    })

    it("displays an error when inbox retrieval fails", async () => {
        fetchAllPages.mockRejectedValueOnce(
            loadError
        )

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to load inbox."
        )
    })

    it("provides a retry button after retrieval failure", async () => {
        fetchAllPages.mockRejectedValueOnce(
            loadError
        )

        renderPage()

        expect(
            await screen.findByRole("button", {
                name: "Try again",
            })
        ).toBeEnabled()
    })

    it("successfully reloads the inbox after retrying", async () => {
        fetchAllPages.mockRejectedValueOnce(
            loadError
        )

        const { user } = renderPage()

        await user.click(
            await screen.findByRole("button", {
                name: "Try again",
            })
        )

        await waitForInbox()

        expect(inboxCalls()).toHaveLength(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("displays the connection error when the server is unreachable", async () => {
        fetchAllPages.mockRejectedValueOnce(
            new Error("Network Error")
        )

        renderPage()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Can't reach the RideHub server. Check that the backend is running."
        )
    })

    // --------------------------------------------------
    // Conversation grouping and display - 8 tests
    // --------------------------------------------------

    it("groups messages into one conversation per participant", async () => {
        renderPage()

        await waitForInbox()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)
    })

    it("displays the participants in the inbox", async () => {
        renderPage()

        await waitForInbox()

        for (const person of [jordan, alex, shop]) {
            expect(
                conversationButton(person)
            ).toBeInTheDocument()
        }
    })

    it("preserves the newest-first conversation order", async () => {
        renderPage()

        await waitForInbox()

        const rows = screen.getAllByRole("listitem")

        expect(rows[0]).toHaveTextContent(
            jordan.display_name
        )

        expect(rows[1]).toHaveTextContent(
            alex.display_name
        )

        expect(rows[2]).toHaveTextContent(
            shop.display_name
        )
    })

    it("displays the latest incoming message preview", async () => {
        renderPage()

        await waitForInbox()

        expect(
            conversationButton(jordan)
        ).toHaveTextContent(
            jordanMessage.content
        )
    })

    it("prefixes outgoing conversation previews with You", async () => {
        renderPage()

        await waitForInbox()

        expect(
            conversationButton(alex)
        ).toHaveTextContent(
            `You: ${alexMessage.content}`
        )
    })

    it("does not use an older message as the latest preview", async () => {
        renderPage()

        await waitForInbox()

        expect(
            conversationButton(jordan)
        ).not.toHaveTextContent(
            olderJordanMessage.content
        )
    })

    it("displays guidance when the inbox is empty", async () => {
        serverMessages = []

        renderPage()

        expect(
            await screen.findByText(
                /No conversations yet/i
            )
        ).toBeInTheDocument()
    })

    it("displays conversation selection guidance when none is selected", async () => {
        renderPage()

        await waitForInbox()

        expect(
            screen.getByText(
                "Pick a conversation to read it."
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Conversation selection and navigation - 8 tests
    // --------------------------------------------------

    it("does not open a conversation by default", async () => {
        renderPage()

        await waitForInbox()

        expect(
            screen.queryByRole("log")
        ).not.toBeInTheDocument()
    })

    it("opens a conversation when its participant is selected", async () => {
        const { user } = renderPage()

        await selectConversation(user, jordan)

        expect(
            conversationLog()
        ).toHaveAccessibleName(
            `Conversation with ${jordan.display_name}`
        )
    })

    it("stores the selected participant in the URL", async () => {
        const { user } = renderPage()

        await selectConversation(user, jordan)

        expect(
            currentLocation()
        ).toHaveTextContent(
            `/messages?with=${jordan.id}`
        )
    })

    it("opens the conversation specified by the URL", async () => {
        renderPage({
            path: `/messages?with=${alex.id}`,
        })

        expect(
            await screen.findByRole("log", {
                name: `Conversation with ${alex.display_name}`,
            })
        ).toBeInTheDocument()
    })

    it("does not select an unknown participant from the URL", async () => {
        renderPage({
            path: "/messages?with=999999",
        })

        await waitForInbox()

        expect(
            screen.queryByRole("log")
        ).not.toBeInTheDocument()

        expect(
            screen.getByText(
                "Pick a conversation to read it."
            )
        ).toBeInTheDocument()
    })

    it("switches between conversations and retrieves the correct messages", async () => {
        const { user } = renderPage()

        await selectConversation(user, jordan)

        await within(
            conversationLog()
        ).findByText(jordanMessage.content)

        await user.click(
            conversationButton(alex)
        )

        expect(
            await within(
                conversationLog()
            ).findByText(alexMessage.content)
        ).toBeInTheDocument()

        expect(
            within(
                conversationLog()
            ).queryByText(jordanMessage.content)
        ).not.toBeInTheDocument()

        expect(
            conversationCalls(alex)
        ).toHaveLength(1)
    })

    it("returns to the conversation list when Back is selected", async () => {
        const { user } = renderPage()

        await selectConversation(user, jordan)

        await user.click(
            screen.getByRole("button", {
                name: "Back to conversations",
            })
        )

        expect(
            screen.queryByRole("log")
        ).not.toBeInTheDocument()

        expect(
            currentLocation()
        ).toHaveTextContent("/messages?with=")
    })

    it("clears the previous conversation draft when switching participants", async () => {
        const { user } = renderPage()

        await selectConversation(user, jordan)

        await user.type(
            messageInput(),
            "Unsent draft for Jordan"
        )

        await user.click(
            conversationButton(alex)
        )

        expect(
            messageInput()
        ).toHaveValue("")
    })

    // --------------------------------------------------
    // Conversation search - 5 tests
    // --------------------------------------------------

    it("renders the conversation search field", async () => {
        renderPage()

        await waitForInbox()

        expect(
            searchInput()
        ).toBeInTheDocument()
    })

    it("filters conversations as the user searches", async () => {
        const { user } = renderPage()

        await waitForInbox()

        await user.type(
            searchInput(),
            "Jordan"
        )

        expect(
            conversationButton(jordan)
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: /Alex Morgan/i,
            })
        ).not.toBeInTheDocument()
    })

    it("supports case-insensitive participant searches", async () => {
        const { user } = renderPage()

        await waitForInbox()

        await user.type(
            searchInput(),
            "pErFoRmAnCe"
        )

        expect(
            conversationButton(shop)
        ).toBeInTheDocument()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(1)
    })

    it("displays a no-match message when searching for an unknown person", async () => {
        const { user } = renderPage()

        await waitForInbox()

        await user.type(
            searchInput(),
            "Unknown Person"
        )

        expect(
            screen.getByText(
                "No conversations match."
            )
        ).toBeInTheDocument()
    })

    it("restores all conversations when the search is cleared", async () => {
        const { user } = renderPage()

        await waitForInbox()

        await user.type(
            searchInput(),
            "Jordan"
        )

        await user.clear(searchInput())

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(3)
    })

    // --------------------------------------------------
    // Marketplace integration - 9 tests
    // --------------------------------------------------

    it("creates a starter conversation for a new marketplace recipient", async () => {
        renderPage({
            state: marketplaceState(),
        })

        await waitForInbox()

        expect(
            conversationButton(taylor)
        ).toHaveTextContent("New conversation")
    })

    it("places a new marketplace conversation at the top of the inbox", async () => {
        renderPage({
            state: marketplaceState(),
        })

        await waitForInbox()

        const list = screen.getByRole("list")

        expect(
            within(list).getAllByRole("listitem")[0]
        ).toHaveTextContent(
            taylor.display_name
        )
    })

    it("automatically selects the marketplace recipient", async () => {
        renderPage({
            state: marketplaceState(),
        })

        expect(
            await screen.findByRole("log", {
                name: `Conversation with ${taylor.display_name}`,
            })
        ).toBeInTheDocument()
    })

    it("attaches the marketplace listing to the starter conversation", async () => {
        renderPage({
            state: marketplaceState(),
        })

        await waitForInbox()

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

    it("does not duplicate an existing marketplace conversation", async () => {
        renderPage({
            state: marketplaceState(jordan),
        })

        await waitForInbox()

        expect(
            screen.getAllByRole("button", {
                name: /Jordan Miller/i,
            })
        ).toHaveLength(1)
    })

    it("allows an explicit URL selection to override the marketplace recipient", async () => {
        renderPage({
            path: `/messages?with=${alex.id}`,
            state: marketplaceState(),
        })

        expect(
            await screen.findByRole("log", {
                name: `Conversation with ${alex.display_name}`,
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Don't attach this listing",
            })
        ).not.toBeInTheDocument()
    })

    it("does not automatically open the starter conversation when the URL selection is empty", async () => {
        renderPage({
            path: "/messages?with=",
            state: marketplaceState(),
        })

        await waitForInbox()

        expect(
            screen.queryByRole("log")
        ).not.toBeInTheDocument()

        expect(
            conversationButton(taylor)
        ).toBeInTheDocument()
    })

    it("includes the listing ID in the first marketplace message", async () => {
        const { user } = renderPage({
            state: marketplaceState(),
        })

        await screen.findByText(
            "No messages yet. Say hello!"
        )

        await sendText(
            user,
            "Is this listing available?"
        )

        expect(api.post).toHaveBeenCalledWith(
            "/messages",
            {
                recipient_id: taylor.id,
                content: "Is this listing available?",
                listing_id: listing.id,
            }
        )
    })

    it("does not reattach the listing after sending and reopening the conversation", async () => {
        const { user } = renderPage({
            state: marketplaceState(),
        })

        await screen.findByText(
            "No messages yet. Say hello!"
        )

        await sendText(
            user,
            "Is this listing available?"
        )

        await within(
            conversationLog()
        ).findByText(
            "Is this listing available?"
        )

        await user.click(
            conversationButton(jordan)
        )

        await user.click(
            conversationButton(taylor)
        )

        expect(
            screen.queryByRole("button", {
                name: "Don't attach this listing",
            })
        ).not.toBeInTheDocument()

        await within(
            conversationLog()
        ).findByText(
            "Is this listing available?"
        )

        await sendText(
            user,
            "Thank you!"
        )

        expect(api.post).toHaveBeenLastCalledWith(
            "/messages",
            {
                recipient_id: taylor.id,
                content: "Thank you!",
            }
        )
    })

    // --------------------------------------------------
    // Message submission - 6 tests
    // --------------------------------------------------

    it("sends messages to the selected recipient", async () => {
        const { user } = renderPage()

        await selectConversation(user, jordan)

        await within(
            conversationLog()
        ).findByText(jordanMessage.content)

        await sendText(
            user,
            "Hello from RideHub!"
        )

        expect(api.post).toHaveBeenCalledWith(
            "/messages",
            {
                recipient_id: jordan.id,
                content: "Hello from RideHub!",
            }
        )
    })

    it("updates the conversation log after sending", async () => {
        const { user } = renderPage()

        await selectConversation(user, jordan)

        await within(
            conversationLog()
        ).findByText(jordanMessage.content)

        await sendText(
            user,
            "New message!"
        )

        expect(
            await within(
                conversationLog()
            ).findByText("New message!")
        ).toBeInTheDocument()
    })

    it("updates the inbox preview after sending", async () => {
        const { user } = renderPage()

        await selectConversation(user, jordan)

        await within(
            conversationLog()
        ).findByText(jordanMessage.content)

        await sendText(
            user,
            "Updated preview"
        )

        await waitFor(() => {
            expect(
                conversationButton(jordan)
            ).toHaveTextContent(
                "You: Updated preview"
            )
        })
    })

    it("moves a recently messaged conversation to the top of the inbox", async () => {
        const { user } = renderPage()

        await selectConversation(user, alex)

        await within(
            conversationLog()
        ).findByText(alexMessage.content)

        await sendText(
            user,
            "Latest conversation"
        )

        await waitFor(() => {
            const firstButton =
                screen.getAllByRole("button").find(
                    (button) =>
                        button.textContent.includes(
                            alex.display_name
                        ) ||
                        button.textContent.includes(
                            jordan.display_name
                        ) ||
                        button.textContent.includes(
                            shop.display_name
                        )
                )

            expect(firstButton).toHaveTextContent(
                alex.display_name
            )
        })
    })

    it("preserves the draft and inbox preview when sending fails", async () => {
        api.post.mockRejectedValueOnce(
            sendError
        )

        const { user } = renderPage()

        await selectConversation(user, jordan)

        await within(
            conversationLog()
        ).findByText(jordanMessage.content)

        await sendText(
            user,
            "Failed message"
        )

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to send message."
        )

        expect(
            messageInput()
        ).toHaveValue("Failed message")

        expect(
            conversationButton(jordan)
        ).toHaveTextContent(
            jordanMessage.content
        )
    })

    it("successfully retries a failed message", async () => {
        api.post.mockRejectedValueOnce(
            sendError
        )

        const { user } = renderPage()

        await selectConversation(user, jordan)

        await within(
            conversationLog()
        ).findByText(jordanMessage.content)

        await sendText(
            user,
            "Retry this message"
        )

        await screen.findByRole("alert")

        await user.click(sendButton())

        expect(
            await within(
                conversationLog()
            ).findByText(
                "Retry this message"
            )
        ).toBeInTheDocument()

        expect(api.post).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Read status and sidebar events - 5 tests
    // --------------------------------------------------

    it("displays unread counts for incoming messages", async () => {
        serverMessages[0].is_read = false

        renderPage()

        await waitForInbox()

        expect(
            conversationButton(jordan)
        ).toHaveAccessibleName(
            /1\s*unread/i
        )
    })

    it("marks a conversation as read when opened", async () => {
        serverMessages[0].is_read = false

        const { user } = renderPage()

        await selectConversation(user, jordan)

        await waitFor(() => {
            expect(api.put).toHaveBeenCalledWith(
                "/messages/read",
                {
                    other_user_id: jordan.id,
                }
            )
        })
    })

    it("removes the unread badge after successful read confirmation", async () => {
        serverMessages[0].is_read = false

        const { user } = renderPage()

        await selectConversation(user, jordan)

        await waitFor(() => {
            expect(
                conversationButton(jordan)
            ).not.toHaveAccessibleName(
                /unread/i
            )
        })
    })

    it("dispatches the message-read event for the sidebar badge", async () => {
        serverMessages[0].is_read = false

        const listener = vi.fn()

        window.addEventListener(
            MESSAGES_READ_EVENT,
            listener
        )

        try {
            const { user } = renderPage()

            await selectConversation(user, jordan)

            await waitFor(() => {
                expect(listener).toHaveBeenCalledTimes(1)
            })
        } finally {
            window.removeEventListener(
                MESSAGES_READ_EVENT,
                listener
            )
        }
    })

    it("preserves unread counts when marking messages as read fails", async () => {
        serverMessages[0].is_read = false

        api.put.mockRejectedValueOnce(
            loadError
        )

        const { user } = renderPage()

        await selectConversation(user, jordan)

        await within(
            conversationLog()
        ).findByText(jordanMessage.content)

        expect(
            conversationButton(jordan)
        ).toHaveAccessibleName(
            /1\s*unread/i
        )
    })

    // --------------------------------------------------
    // Automatic refresh and cleanup - 6 tests
    // --------------------------------------------------

    it("automatically refreshes the inbox after twenty seconds", async () => {
        vi.useFakeTimers()

        renderPage()

        await act(async () => {})

        expect(inboxCalls()).toHaveLength(1)

        await act(async () => {
            await vi.advanceTimersByTimeAsync(20000)
        })

        expect(inboxCalls()).toHaveLength(2)
    })

    it("does not refresh before the twenty-second interval", async () => {
        vi.useFakeTimers()

        renderPage()

        await act(async () => {})

        await act(async () => {
            await vi.advanceTimersByTimeAsync(19999)
        })

        expect(inboxCalls()).toHaveLength(1)

        await act(async () => {
            await vi.advanceTimersByTimeAsync(1)
        })

        expect(inboxCalls()).toHaveLength(2)
    })

    it("refreshes the selected conversation along with the inbox", async () => {
        vi.useFakeTimers()

        renderPage({
            path: `/messages?with=${jordan.id}`,
        })

        await act(async () => {})

        expect(
            conversationCalls(jordan)
        ).toHaveLength(1)

        await act(async () => {
            await vi.advanceTimersByTimeAsync(20000)
        })

        expect(inboxCalls()).toHaveLength(2)

        expect(
            conversationCalls(jordan)
        ).toHaveLength(2)
    })

    it("displays newly received conversations after automatic refresh", async () => {
        vi.useFakeTimers()

        renderPage()

        await act(async () => {})

        serverMessages = [
            makeMessage({
                id: 900,
                sender: taylor,
                content: "New incoming message",
            }),
            ...serverMessages,
        ]

        await act(async () => {
            await vi.advanceTimersByTimeAsync(20000)
        })

        expect(
            conversationButton(taylor)
        ).toHaveTextContent(
            "New incoming message"
        )
    })

    it("preserves the existing inbox when automatic refresh fails", async () => {
        vi.useFakeTimers()

        renderPage()

        await act(async () => {})

        fetchAllPages.mockRejectedValueOnce(
            loadError
        )

        await act(async () => {
            await vi.advanceTimersByTimeAsync(20000)
        })

        expect(
            conversationButton(jordan)
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("stops automatic refresh when the page unmounts", async () => {
        vi.useFakeTimers()

        const { unmount } = renderPage()

        await act(async () => {})

        expect(inboxCalls()).toHaveLength(1)

        unmount()

        await act(async () => {
            await vi.advanceTimersByTimeAsync(60000)
        })

        expect(inboxCalls()).toHaveLength(1)
    })
})
