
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
    waitFor,
} from "@testing-library/react"

import userEvent from "@testing-library/user-event"
import { useState } from "react"

import MessageComposer from "@/components/messages/MessageComposer"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const listing = {
    id: 701,
    title: "Harley-Davidson Touring Exhaust",
}

const secondListing = {
    id: 702,
    title: "Full Face Motorcycle Helmet",
}

const sendError = {
    response: {
        status: 500,
        data: {
            detail: "Unable to send your message.",
        },
    },
}

const forbiddenError = {
    response: {
        status: 403,
        data: {
            detail: "You cannot message this recipient.",
        },
    },
}

const onSend = vi.fn()
const onRemoveListing = vi.fn()

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function renderComposer(props = {}) {
    const user = userEvent.setup()

    return {
        ...render(
            <MessageComposer
                listing={null}
                onRemoveListing={onRemoveListing}
                onSend={onSend}
                {...props}
            />
        ),
        user,
    }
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

function removeListingButton() {
    return screen.getByRole("button", {
        name: "Don't attach this listing",
    })
}

function AttachmentHarness() {
    const [attachedListing, setAttachedListing] =
        useState(listing)

    return (
        <MessageComposer
            listing={attachedListing}
            onRemoveListing={() => {
                onRemoveListing()
                setAttachedListing(null)
            }}
            onSend={onSend}
        />
    )
}

beforeEach(() => {
    vi.resetAllMocks()

    onSend.mockResolvedValue(undefined)
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("MessageComposer", () => {

    // --------------------------------------------------
    // Rendering and accessibility - 5 tests
    // --------------------------------------------------

    it("renders an accessible message input", () => {
        renderComposer()

        expect(
            messageInput()
        ).toBeInTheDocument()
    })

    it("renders an accessible send button", () => {
        renderComposer()

        expect(
            sendButton()
        ).toBeInTheDocument()

        expect(
            sendButton()
        ).toHaveAttribute("type", "submit")
    })

    it("displays the message input placeholder", () => {
        renderComposer()

        expect(
            screen.getByPlaceholderText(
                /^Write a message/i
            )
        ).toBe(messageInput())
    })

    it("disables browser autocomplete for the message input", () => {
        renderComposer()

        expect(
            messageInput()
        ).toHaveAttribute("autocomplete", "off")
    })

    it("marks the send icon as decorative", () => {
        renderComposer()

        const icon = sendButton().querySelector("svg")

        expect(icon).toBeInTheDocument()

        expect(icon).toHaveAttribute(
            "aria-hidden",
            "true"
        )
    })

    // --------------------------------------------------
    // Input and validation - 6 tests
    // --------------------------------------------------

    it("initializes the message input as empty", () => {
        renderComposer()

        expect(
            messageInput()
        ).toHaveValue("")
    })

    it("disables sending when the input is empty", () => {
        renderComposer()

        expect(
            sendButton()
        ).toBeDisabled()
    })

    it("updates the controlled input as the user types", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Is this exhaust still available?"
        )

        expect(
            messageInput()
        ).toHaveValue(
            "Is this exhaust still available?"
        )
    })

    it("enables sending when the input contains a message", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Hello!"
        )

        expect(
            sendButton()
        ).toBeEnabled()
    })

    it("disables sending for whitespace-only input", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "    "
        )

        expect(
            sendButton()
        ).toBeDisabled()

        await user.click(sendButton())

        expect(
            onSend
        ).not.toHaveBeenCalled()
    })

    it("disables sending again when the message is cleared", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Hello!"
        )

        expect(
            sendButton()
        ).toBeEnabled()

        await user.clear(messageInput())

        expect(
            sendButton()
        ).toBeDisabled()
    })

    // --------------------------------------------------
    // Message submission - 7 tests
    // --------------------------------------------------

    it("submits the message through the onSend callback", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Is this still available?"
        )

        await user.click(sendButton())

        expect(onSend).toHaveBeenCalledWith(
            "Is this still available?"
        )

        expect(onSend).toHaveBeenCalledTimes(1)
    })

    it("trims leading and trailing whitespace before sending", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "   Hello Jordan!   "
        )

        await user.click(sendButton())

        expect(onSend).toHaveBeenCalledWith(
            "Hello Jordan!"
        )
    })

    it("preserves internal whitespace within a message", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Hello   Jordan!"
        )

        await user.click(sendButton())

        expect(onSend).toHaveBeenCalledWith(
            "Hello   Jordan!"
        )
    })

    it("clears the message input after successful submission", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Thank you!"
        )

        await user.click(sendButton())

        await waitFor(() => {
            expect(
                messageInput()
            ).toHaveValue("")
        })

        expect(
            sendButton()
        ).toBeDisabled()
    })

    it("submits a message using the Enter key", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Hello!{Enter}"
        )

        expect(onSend).toHaveBeenCalledWith(
            "Hello!"
        )

        expect(onSend).toHaveBeenCalledTimes(1)
    })

    it("does not submit whitespace-only input using Enter", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "   {Enter}"
        )

        expect(
            onSend
        ).not.toHaveBeenCalled()
    })

    it("allows multiple messages to be sent sequentially", async () => {
        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "First message"
        )

        await user.click(sendButton())

        await waitFor(() => {
            expect(
                messageInput()
            ).toHaveValue("")
        })

        await user.type(
            messageInput(),
            "Second message"
        )

        await user.click(sendButton())

        expect(onSend).toHaveBeenCalledTimes(2)

        expect(onSend).toHaveBeenNthCalledWith(
            1,
            "First message"
        )

        expect(onSend).toHaveBeenNthCalledWith(
            2,
            "Second message"
        )
    })

    // --------------------------------------------------
    // Marketplace attachments - 6 tests
    // --------------------------------------------------

    it("does not display attachment controls without a listing", () => {
        renderComposer()

        expect(
            screen.queryByText(/^About:/i)
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Don't attach this listing",
            })
        ).not.toBeInTheDocument()
    })

    it("displays the attached marketplace listing title", () => {
        renderComposer({ listing })

        expect(
            screen.getByText(
                listing.title,
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            screen.getByText(/^About:/i)
        ).toBeInTheDocument()
    })

    it("renders an accessible attachment removal button", () => {
        renderComposer({ listing })

        expect(
            removeListingButton()
        ).toBeEnabled()

        expect(
            removeListingButton()
        ).toHaveAttribute("type", "button")
    })

    it("calls onRemoveListing without submitting the message", async () => {
        const { user } = renderComposer({
            listing,
        })

        await user.type(
            messageInput(),
            "Hello!"
        )

        await user.click(
            removeListingButton()
        )

        expect(
            onRemoveListing
        ).toHaveBeenCalledTimes(1)

        expect(
            onSend
        ).not.toHaveBeenCalled()

        expect(
            messageInput()
        ).toHaveValue("Hello!")
    })

    it("removes the attachment when the parent updates the listing prop", async () => {
        const user = userEvent.setup()

        render(<AttachmentHarness />)

        await user.type(
            messageInput(),
            "Is this available?"
        )

        await user.click(
            removeListingButton()
        )

        expect(
            screen.queryByText(
                listing.title,
                { exact: true }
            )
        ).not.toBeInTheDocument()

        expect(
            screen.queryByRole("button", {
                name: "Don't attach this listing",
            })
        ).not.toBeInTheDocument()

        expect(
            messageInput()
        ).toHaveValue("Is this available?")
    })

    it("updates the displayed attachment when the listing changes", () => {
        const { rerender } = renderComposer({
            listing,
        })

        rerender(
            <MessageComposer
                listing={secondListing}
                onRemoveListing={onRemoveListing}
                onSend={onSend}
            />
        )

        expect(
            screen.getByText(
                secondListing.title,
                { exact: true }
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                listing.title,
                { exact: true }
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Pending submission - 4 tests
    // --------------------------------------------------

    it("disables the send button while submission is pending", async () => {
        let resolveRequest

        onSend.mockImplementationOnce(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Pending message"
        )

        await user.click(sendButton())

        expect(
            sendButton()
        ).toBeDisabled()

        resolveRequest()

        await waitFor(() => {
            expect(
                messageInput()
            ).toHaveValue("")
        })
    })

    it("preserves the message text while submission is pending", async () => {
        let resolveRequest

        onSend.mockImplementationOnce(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Please respond when available."
        )

        await user.click(sendButton())

        expect(
            messageInput()
        ).toHaveValue(
            "Please respond when available."
        )

        resolveRequest()

        await waitFor(() => {
            expect(
                messageInput()
            ).toHaveValue("")
        })
    })

    it("prevents duplicate submissions through repeated send button clicks", async () => {
        let resolveRequest

        onSend.mockImplementationOnce(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "One message only"
        )

        await user.click(sendButton())
        await user.click(sendButton())
        await user.click(sendButton())

        expect(
            onSend
        ).toHaveBeenCalledTimes(1)

        resolveRequest()

        await waitFor(() => {
            expect(
                messageInput()
            ).toHaveValue("")
        })
    })

    it("allows a new message after the previous submission completes", async () => {
        let resolveRequest

        onSend.mockImplementationOnce(
            () => new Promise((resolve) => {
                resolveRequest = resolve
            })
        )

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "First message"
        )

        await user.click(sendButton())

        expect(
            sendButton()
        ).toBeDisabled()

        resolveRequest()

        await waitFor(() => {
            expect(
                messageInput()
            ).toHaveValue("")
        })

        await user.type(
            messageInput(),
            "Another message"
        )

        expect(
            sendButton()
        ).toBeEnabled()

        await user.click(sendButton())

        expect(onSend).toHaveBeenCalledTimes(2)

        expect(onSend).toHaveBeenLastCalledWith(
            "Another message"
        )
    })

    // --------------------------------------------------
    // Error handling and recovery - 6 tests
    // --------------------------------------------------

    it("displays the API error when sending fails", async () => {
        onSend.mockRejectedValueOnce(sendError)

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Hello!"
        )

        await user.click(sendButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to send your message."
        )
    })

    it("preserves the original message after a failed submission", async () => {
        onSend.mockRejectedValueOnce(sendError)

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "   Please respond.   "
        )

        await user.click(sendButton())

        await screen.findByRole("alert")

        expect(
            messageInput()
        ).toHaveValue(
            "   Please respond.   "
        )

        expect(onSend).toHaveBeenCalledWith(
            "Please respond."
        )
    })

    it("re-enables the send button after a failed submission", async () => {
        onSend.mockRejectedValueOnce(sendError)

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Try sending this."
        )

        await user.click(sendButton())

        await screen.findByRole("alert")

        expect(
            sendButton()
        ).toBeEnabled()
    })

    it("allows a failed message to be retried successfully", async () => {
        onSend
            .mockRejectedValueOnce(sendError)
            .mockResolvedValueOnce(undefined)

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Retry this message."
        )

        await user.click(sendButton())

        await screen.findByRole("alert")

        await user.click(sendButton())

        await waitFor(() => {
            expect(
                messageInput()
            ).toHaveValue("")
        })

        expect(onSend).toHaveBeenCalledTimes(2)

        expect(onSend).toHaveBeenNthCalledWith(
            1,
            "Retry this message."
        )

        expect(onSend).toHaveBeenNthCalledWith(
            2,
            "Retry this message."
        )

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })

    it("displays a connection error when the backend is unreachable", async () => {
        onSend.mockRejectedValueOnce(
            new Error("Network Error")
        )

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Hello!"
        )

        await user.click(sendButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Can't reach the RideHub server. Check that the backend is running."
        )

        expect(
            messageInput()
        ).toHaveValue("Hello!")
    })

    it("replaces the previous error when a subsequent submission fails differently", async () => {
        onSend
            .mockRejectedValueOnce(sendError)
            .mockRejectedValueOnce(forbiddenError)

        const { user } = renderComposer()

        await user.type(
            messageInput(),
            "Hello!"
        )

        await user.click(sendButton())

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to send your message."
        )

        await user.click(sendButton())

        await waitFor(() => {
            expect(
                screen.getByRole("alert")
            ).toHaveTextContent(
                "You cannot message this recipient."
            )
        })

        expect(
            screen.queryByText(
                "Unable to send your message."
            )
        ).not.toBeInTheDocument()

        expect(
            messageInput()
        ).toHaveValue("Hello!")

        expect(
            sendButton()
        ).toBeEnabled()
    })
})
