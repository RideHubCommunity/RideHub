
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
} from "@testing-library/react"

import userEvent from "@testing-library/user-event"
import { useState } from "react"

import ConversationList from "@/components/messages/ConversationList"
import { conversationTime } from "@/lib/messages"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const MY_ID = 501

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

const jordanConversation = {
    other: jordan,
    last: {
        id: 101,
        sender_id: jordan.id,
        recipient_id: MY_ID,
        content: "Is the exhaust still available?",
        created_at: "2026-12-02T08:30:00Z",
        is_read: false,
    },
    unread: 3,
}

const alexConversation = {
    other: alex,
    last: {
        id: 102,
        sender_id: MY_ID,
        recipient_id: alex.id,
        content: "Thanks for the information!",
        created_at: "2026-12-01T18:00:00Z",
        is_read: true,
    },
    unread: 0,
}

const shopConversation = {
    other: shop,
    last: {
        id: 103,
        sender_id: shop.id,
        recipient_id: MY_ID,
        content: "Your motorcycle is ready.",
        created_at: "2026-11-30T12:00:00Z",
        is_read: false,
    },
    unread: 1,
}

const newConversation = {
    other: taylor,
    last: null,
    unread: 0,
}

const conversations = [
    jordanConversation,
    alexConversation,
    shopConversation,
    newConversation,
]

const onSearch = vi.fn()
const onSelect = vi.fn()

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function renderList(props = {}) {
    const user = userEvent.setup()

    return {
        ...render(
            <ConversationList
                conversations={conversations}
                selectedId={null}
                myId={MY_ID}
                search=""
                onSearch={onSearch}
                onSelect={onSelect}
                {...props}
            />
        ),
        user,
    }
}

function conversationButton(name) {
    return screen.getByRole("button", {
        name: new RegExp(name, "i"),
    })
}

function searchInput() {
    return screen.getByRole("searchbox", {
        name: "Search conversations",
    })
}

function SearchHarness() {
    const [search, setSearch] = useState("")

    return (
        <ConversationList
            conversations={conversations}
            selectedId={null}
            myId={MY_ID}
            search={search}
            onSearch={(value) => {
                onSearch(value)
                setSearch(value)
            }}
            onSelect={onSelect}
        />
    )
}

function SelectionHarness() {
    const [selectedId, setSelectedId] =
        useState(null)

    return (
        <ConversationList
            conversations={conversations}
            selectedId={selectedId}
            myId={MY_ID}
            search=""
            onSearch={onSearch}
            onSelect={(id) => {
                onSelect(id)
                setSelectedId(id)
            }}
        />
    )
}

beforeEach(() => {
    vi.resetAllMocks()
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("ConversationList", () => {

    // --------------------------------------------------
    // Rendering and accessibility - 5 tests
    // --------------------------------------------------

    it("renders the Messages heading", () => {
        renderList()

        expect(
            screen.getByRole("heading", {
                name: "Messages",
                level: 1,
            })
        ).toBeInTheDocument()
    })

    it("renders an accessible conversation search input", () => {
        renderList()

        expect(
            searchInput()
        ).toBeInTheDocument()
    })

    it("renders the search placeholder", () => {
        renderList()

        expect(
            searchInput()
        ).toHaveAttribute(
            "placeholder",
            "Search conversations"
        )
    })

    it("marks the search icon as decorative", () => {
        const { container } = renderList()

        const icon = container.querySelector(
            "svg.lucide-search"
        )

        expect(icon).toBeInTheDocument()

        expect(icon).toHaveAttribute(
            "aria-hidden",
            "true"
        )
    })

    it("renders conversations as a list of interactive buttons", () => {
        renderList()

        const list = screen.getByRole("list")

        expect(
            within(list).getAllByRole("listitem")
        ).toHaveLength(4)

        expect(
            within(list).getAllByRole("button")
        ).toHaveLength(4)
    })

    // --------------------------------------------------
    // Conversation display - 6 tests
    // --------------------------------------------------

    it("displays all conversation participant names", () => {
        renderList()

        for (const conversation of conversations) {
            expect(
                screen.getByText(
                    conversation.other.display_name,
                    { exact: true }
                )
            ).toBeInTheDocument()
        }
    })

    it("renders one conversation row per participant", () => {
        renderList()

        expect(
            screen.getAllByRole("listitem")
        ).toHaveLength(conversations.length)
    })

    it("preserves the supplied conversation order", () => {
        renderList()

        const buttons = screen.getAllByRole("button")

        expect(buttons[0]).toHaveTextContent(
            jordan.display_name
        )

        expect(buttons[1]).toHaveTextContent(
            alex.display_name
        )

        expect(buttons[2]).toHaveTextContent(
            shop.display_name
        )

        expect(buttons[3]).toHaveTextContent(
            taylor.display_name
        )
    })

    it("renders rider initials through PersonAvatar", () => {
        renderList()

        expect(
            within(
                conversationButton(jordan.display_name)
            ).getByText("JM", { exact: true })
        ).toBeInTheDocument()
    })

    it("renders a wrench avatar for workshop conversations", () => {
        renderList()

        const button = conversationButton(
            shop.display_name
        )

        expect(
            button.querySelector("svg.lucide-wrench")
        ).toBeInTheDocument()
    })

    it("renders conversation buttons with type button", () => {
        renderList()

        for (const button of screen.getAllByRole("button")) {
            expect(button).toHaveAttribute(
                "type",
                "button"
            )
        }
    })

    // --------------------------------------------------
    // Message previews - 5 tests
    // --------------------------------------------------

    it("displays the latest incoming message content", () => {
        renderList()

        expect(
            within(
                conversationButton(jordan.display_name)
            ).getByText(
                jordanConversation.last.content,
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("prefixes outgoing messages with You", () => {
        renderList()

        expect(
            screen.getByText(
                `You: ${alexConversation.last.content}`,
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("does not prefix incoming messages with You", () => {
        renderList()

        expect(
            screen.queryByText(
                `You: ${jordanConversation.last.content}`,
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    it("displays New conversation when no message exists", () => {
        renderList()

        expect(
            within(
                conversationButton(taylor.display_name)
            ).getByText(
                "New conversation",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("determines outgoing previews using the supplied current-user ID", () => {
        renderList({
            myId: jordan.id,
            conversations: [jordanConversation],
        })

        expect(
            screen.getByText(
                `You: ${jordanConversation.last.content}`,
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    // --------------------------------------------------
    // Unread message indicators - 6 tests
    // --------------------------------------------------

    it("displays the unread count for a conversation", () => {
        renderList()

        const button = conversationButton(
            jordan.display_name
        )

        expect(
            within(button).getByText(
                "3",
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("includes accessible unread message text", () => {
        renderList()

        const button = conversationButton(
            jordan.display_name
        )

        expect(
            within(button).getByText(
                "unread",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(button).toHaveAccessibleName(
            /3\s*unread/i
        )
    })

    it("does not display an unread badge when the count is zero", () => {
        renderList()

        const button = conversationButton(
            alex.display_name
        )

        expect(
            within(button).queryByText(
                "unread",
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    it("maintains independent unread counts for different conversations", () => {
        renderList()

        expect(
            within(
                conversationButton(jordan.display_name)
            ).getByText("3", { exact: true })
        ).toBeInTheDocument()

        expect(
            within(
                conversationButton(shop.display_name)
            ).getByText("1", { exact: true })
        ).toBeInTheDocument()
    })

    it("applies highlighted preview styling to unread conversations", () => {
        renderList()

        expect(
            screen.getByText(
                jordanConversation.last.content,
                { exact: true }
            )
        ).toHaveClass("text-[#e8e5dc]")
    })

    it("applies muted preview styling to read conversations", () => {
        renderList()

        expect(
            screen.getByText(
                `You: ${alexConversation.last.content}`,
                { exact: true }
            )
        ).toHaveClass("text-[#8a8a8a]")
    })

    // --------------------------------------------------
    // Conversation selection - 6 tests
    // --------------------------------------------------

    it("does not mark any conversation as selected initially", () => {
        renderList()

        for (const button of screen.getAllByRole("button")) {
            expect(button).not.toHaveAttribute(
                "aria-current"
            )
        }
    })

    it("marks the selected conversation as current", () => {
        renderList({
            selectedId: jordan.id,
        })

        expect(
            conversationButton(jordan.display_name)
        ).toHaveAttribute(
            "aria-current",
            "true"
        )
    })

    it("does not mark other conversations as current", () => {
        renderList({
            selectedId: jordan.id,
        })

        expect(
            conversationButton(alex.display_name)
        ).not.toHaveAttribute("aria-current")

        expect(
            conversationButton(shop.display_name)
        ).not.toHaveAttribute("aria-current")
    })

    it("applies selected styling to the active conversation", () => {
        renderList({
            selectedId: jordan.id,
        })

        expect(
            conversationButton(jordan.display_name)
        ).toHaveClass("border-[#a5444c]")

        expect(
            conversationButton(jordan.display_name)
        ).toHaveClass("bg-white/5")
    })

    it("calls onSelect with the selected participant ID", async () => {
        const { user } = renderList()

        await user.click(
            conversationButton(alex.display_name)
        )

        expect(onSelect).toHaveBeenCalledTimes(1)

        expect(onSelect).toHaveBeenCalledWith(
            alex.id
        )
    })

    it("updates the active conversation when the parent changes selection", async () => {
        const user = userEvent.setup()

        render(<SelectionHarness />)

        await user.click(
            conversationButton(jordan.display_name)
        )

        expect(
            conversationButton(jordan.display_name)
        ).toHaveAttribute(
            "aria-current",
            "true"
        )

        await user.click(
            conversationButton(shop.display_name)
        )

        expect(
            conversationButton(shop.display_name)
        ).toHaveAttribute(
            "aria-current",
            "true"
        )

        expect(
            conversationButton(jordan.display_name)
        ).not.toHaveAttribute("aria-current")

        expect(onSelect).toHaveBeenLastCalledWith(
            shop.id
        )
    })

    // --------------------------------------------------
    // Search and filtering - 9 tests
    // --------------------------------------------------

    it("displays the supplied search value", () => {
        renderList({
            search: "Jordan",
        })

        expect(
            searchInput()
        ).toHaveValue("Jordan")
    })

    it("calls onSearch when the search input changes", async () => {
        const user = userEvent.setup()

        render(<SearchHarness />)

        await user.type(
            searchInput(),
            "Jordan"
        )

        expect(onSearch).toHaveBeenLastCalledWith(
            "Jordan"
        )
    })

    it("filters conversations by participant name", () => {
        renderList({
            search: "Jordan",
        })

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(1)

        expect(
            conversationButton(jordan.display_name)
        ).toBeInTheDocument()
    })

    it("performs case-insensitive conversation searches", () => {
        renderList({
            search: "jOrDaN",
        })

        expect(
            conversationButton(jordan.display_name)
        ).toBeInTheDocument()

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(1)
    })

    it("trims leading and trailing whitespace from the search query", () => {
        renderList({
            search: "   Alex   ",
        })

        expect(
            conversationButton(alex.display_name)
        ).toBeInTheDocument()

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(1)
    })

    it("supports partial participant-name matches", () => {
        renderList({
            search: "Mill",
        })

        expect(
            conversationButton(jordan.display_name)
        ).toBeInTheDocument()

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(1)
    })

    it("supports searching for workshop participants", () => {
        renderList({
            search: "Performance",
        })

        expect(
            conversationButton(shop.display_name)
        ).toBeInTheDocument()

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(1)
    })

    it("does not search message content when filtering conversations", () => {
        renderList({
            search: "exhaust",
        })

        expect(
            screen.getByText(
                "No conversations match.",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("button")
        ).not.toBeInTheDocument()
    })

    it("restores all conversations when the search is cleared", async () => {
        const user = userEvent.setup()

        render(<SearchHarness />)

        await user.type(
            searchInput(),
            "Jordan"
        )

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(1)

        await user.clear(searchInput())

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(4)

        expect(
            searchInput()
        ).toHaveValue("")
    })

    // --------------------------------------------------
    // Empty states - 3 tests
    // --------------------------------------------------

    it("displays the empty inbox guidance when there are no conversations", () => {
        renderList({
            conversations: [],
        })

        expect(
            screen.getByText(
                /No conversations yet\./i
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                /Message seller.*Marketplace listing/i
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByRole("list")
        ).not.toBeInTheDocument()
    })

    it("displays a different empty state when no conversations match the search", () => {
        renderList({
            search: "Unknown person",
        })

        expect(
            screen.getByText(
                "No conversations match.",
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                /No conversations yet\./i
            )
        ).not.toBeInTheDocument()
    })

    it("treats whitespace-only searches as an unfiltered conversation list", () => {
        renderList({
            search: "    ",
        })

        expect(
            screen.getAllByRole("button")
        ).toHaveLength(4)

        expect(
            screen.queryByText(
                "No conversations match."
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Timestamps - 4 tests
    // --------------------------------------------------

    it("displays the formatted latest-message timestamp", () => {
        renderList()

        const expected = conversationTime(
            jordanConversation.last.created_at
        )

        expect(
            within(
                conversationButton(jordan.display_name)
            ).getByText(
                expected,
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays timestamps for outgoing messages", () => {
        renderList()

        const expected = conversationTime(
            alexConversation.last.created_at
        )

        expect(
            within(
                conversationButton(alex.display_name)
            ).getByText(
                expected,
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("displays timestamps for workshop conversations", () => {
        renderList()

        const expected = conversationTime(
            shopConversation.last.created_at
        )

        expect(
            within(
                conversationButton(shop.display_name)
            ).getByText(
                expected,
                { exact: true }
            )
        ).toBeInTheDocument()
    })

    it("does not display a message timestamp for a new conversation", () => {
        renderList()

        const button = conversationButton(
            taylor.display_name
        )

        expect(button).toHaveTextContent(
            "New conversation"
        )

        for (const conversation of conversations) {
            if (conversation.last) {
                const timestamp = conversationTime(
                    conversation.last.created_at
                )

                expect(
                    within(button).queryByText(
                        timestamp,
                        { exact: true }
                    )
                ).not.toBeInTheDocument()
            }
        }
    })
})
