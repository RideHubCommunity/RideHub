
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest"

import {
    groupConversations,
    conversationTime,
    dayLabel,
    MESSAGES_READ_EVENT,
} from "@/lib/messages"

import {
    formatDay,
    formatTime,
} from "@/lib/datetime"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const me = {
    id: 501,
    display_name: "Giorgi",
}

const jordan = {
    id: 601,
    display_name: "Jordan Miller",
}

const alex = {
    id: 602,
    display_name: "Alex Morgan",
}

const taylor = {
    id: 603,
    display_name: "Taylor Smith",
}

const MY_ID = me.id

function makeMessage({
    id = 1,
    sender = jordan,
    recipient = me,
    isRead = false,
    body = "Hello!",
    createdAt = "2026-12-02T12:00:00Z",
} = {}) {
    return {
        id,
        sender_id: sender.id,
        recipient_id: recipient.id,
        sender,
        recipient,
        is_read: isRead,
        body,
        created_at: createdAt,
    }
}

function localTimestamp(
    year,
    month,
    day,
    hour = 12,
    minute = 0
) {
    return new Date(
        year,
        month - 1,
        day,
        hour,
        minute
    ).toISOString()
}

// --------------------------------------------------
// Conversation grouping
// --------------------------------------------------

describe("groupConversations", () => {

    // Conversation grouping - 12 tests

    it("returns an empty array when there are no messages", () => {
        expect(
            groupConversations([], MY_ID)
        ).toEqual([])
    })

    it("creates a conversation from one incoming message", () => {
        const message = makeMessage()

        expect(
            groupConversations([message], MY_ID)
        ).toEqual([
            {
                other: jordan,
                last: message,
                unread: 1,
            },
        ])
    })

    it("identifies the recipient of an outgoing message", () => {
        const message = makeMessage({
            sender: me,
            recipient: jordan,
        })

        expect(
            groupConversations([message], MY_ID)
        ).toEqual([
            {
                other: jordan,
                last: message,
                unread: 0,
            },
        ])
    })

    it("identifies the sender of an incoming message", () => {
        const message = makeMessage({
            sender: alex,
            recipient: me,
        })

        const result = groupConversations(
            [message],
            MY_ID
        )

        expect(result[0].other).toEqual(alex)
    })

    it("groups multiple incoming messages from the same person", () => {
        const messages = [
            makeMessage({ id: 3 }),
            makeMessage({ id: 2 }),
            makeMessage({ id: 1 }),
        ]

        const result = groupConversations(
            messages,
            MY_ID
        )

        expect(result).toHaveLength(1)
        expect(result[0].other).toEqual(jordan)
    })

    it("groups incoming and outgoing messages into one conversation", () => {
        const messages = [
            makeMessage({
                id: 2,
                sender: me,
                recipient: jordan,
            }),
            makeMessage({
                id: 1,
                sender: jordan,
                recipient: me,
            }),
        ]

        expect(
            groupConversations(messages, MY_ID)
        ).toHaveLength(1)
    })

    it("creates separate conversations for different people", () => {
        const messages = [
            makeMessage({
                id: 3,
                sender: jordan,
            }),
            makeMessage({
                id: 2,
                sender: alex,
            }),
            makeMessage({
                id: 1,
                sender: taylor,
            }),
        ]

        const result = groupConversations(
            messages,
            MY_ID
        )

        expect(result).toHaveLength(3)

        expect(
            result.map((item) => item.other.id)
        ).toEqual([
            jordan.id,
            alex.id,
            taylor.id,
        ])
    })

    it("uses the first encountered message as the latest message", () => {
        const newest = makeMessage({
            id: 2,
            body: "Newest message",
            createdAt: "2026-12-02T12:00:00Z",
        })

        const older = makeMessage({
            id: 1,
            body: "Older message",
            createdAt: "2026-12-01T12:00:00Z",
        })

        const result = groupConversations(
            [newest, older],
            MY_ID
        )

        expect(result[0].last).toBe(newest)
    })

    it("preserves conversation order based on first appearance", () => {
        const messages = [
            makeMessage({
                id: 4,
                sender: alex,
            }),
            makeMessage({
                id: 3,
                sender: jordan,
            }),
            makeMessage({
                id: 2,
                sender: alex,
            }),
            makeMessage({
                id: 1,
                sender: taylor,
            }),
        ]

        const result = groupConversations(
            messages,
            MY_ID
        )

        expect(
            result.map((item) => item.other.id)
        ).toEqual([
            alex.id,
            jordan.id,
            taylor.id,
        ])
    })

    it("groups participants by ID rather than display name", () => {
        const anotherJordan = {
            id: 999,
            display_name: jordan.display_name,
        }

        const messages = [
            makeMessage({
                id: 2,
                sender: jordan,
            }),
            makeMessage({
                id: 1,
                sender: anotherJordan,
            }),
        ]

        expect(
            groupConversations(messages, MY_ID)
        ).toHaveLength(2)
    })

    it("supports different current-user IDs", () => {
        const message = makeMessage({
            sender: jordan,
            recipient: alex,
        })

        const result = groupConversations(
            [message],
            jordan.id
        )

        expect(result[0].other).toEqual(alex)
        expect(result[0].unread).toBe(0)
    })

    it("does not mutate the original message array or objects", () => {
        const messages = [
            makeMessage({ id: 2 }),
            makeMessage({ id: 1 }),
        ]

        const original = JSON.parse(
            JSON.stringify(messages)
        )

        groupConversations(messages, MY_ID)

        expect(messages).toEqual(original)
    })

    // Unread message counting - 10 tests

    it("counts one unread incoming message", () => {
        const result = groupConversations(
            [makeMessage({ isRead: false })],
            MY_ID
        )

        expect(result[0].unread).toBe(1)
    })

    it("does not count a read incoming message", () => {
        const result = groupConversations(
            [makeMessage({ isRead: true })],
            MY_ID
        )

        expect(result[0].unread).toBe(0)
    })

    it("does not count unread outgoing messages", () => {
        const message = makeMessage({
            sender: me,
            recipient: jordan,
            isRead: false,
        })

        const result = groupConversations(
            [message],
            MY_ID
        )

        expect(result[0].unread).toBe(0)
    })

    it("does not count read outgoing messages", () => {
        const message = makeMessage({
            sender: me,
            recipient: jordan,
            isRead: true,
        })

        const result = groupConversations(
            [message],
            MY_ID
        )

        expect(result[0].unread).toBe(0)
    })

    it("counts multiple unread incoming messages", () => {
        const messages = [
            makeMessage({
                id: 3,
                isRead: false,
            }),
            makeMessage({
                id: 2,
                isRead: false,
            }),
            makeMessage({
                id: 1,
                isRead: false,
            }),
        ]

        expect(
            groupConversations(messages, MY_ID)[0].unread
        ).toBe(3)
    })

    it("counts only unread messages in a mixture of read and unread messages", () => {
        const messages = [
            makeMessage({
                id: 4,
                isRead: false,
            }),
            makeMessage({
                id: 3,
                isRead: true,
            }),
            makeMessage({
                id: 2,
                isRead: false,
            }),
            makeMessage({
                id: 1,
                isRead: true,
            }),
        ]

        expect(
            groupConversations(messages, MY_ID)[0].unread
        ).toBe(2)
    })

    it("counts unread incoming messages independently of outgoing messages", () => {
        const messages = [
            makeMessage({
                id: 3,
                sender: me,
                recipient: jordan,
                isRead: false,
            }),
            makeMessage({
                id: 2,
                sender: jordan,
                recipient: me,
                isRead: false,
            }),
            makeMessage({
                id: 1,
                sender: jordan,
                recipient: me,
                isRead: true,
            }),
        ]

        expect(
            groupConversations(messages, MY_ID)[0].unread
        ).toBe(1)
    })

    it("maintains independent unread counts for each conversation", () => {
        const messages = [
            makeMessage({
                id: 4,
                sender: jordan,
                isRead: false,
            }),
            makeMessage({
                id: 3,
                sender: alex,
                isRead: false,
            }),
            makeMessage({
                id: 2,
                sender: jordan,
                isRead: false,
            }),
            makeMessage({
                id: 1,
                sender: alex,
                isRead: true,
            }),
        ]

        const result = groupConversations(
            messages,
            MY_ID
        )

        expect(
            result.find(
                (item) => item.other.id === jordan.id
            ).unread
        ).toBe(2)

        expect(
            result.find(
                (item) => item.other.id === alex.id
            ).unread
        ).toBe(1)
    })

    it("returns zero unread messages for fully read conversations", () => {
        const messages = [
            makeMessage({
                id: 2,
                sender: jordan,
                isRead: true,
            }),
            makeMessage({
                id: 1,
                sender: alex,
                isRead: true,
            }),
        ]

        const result = groupConversations(
            messages,
            MY_ID
        )

        expect(
            result.map((item) => item.unread)
        ).toEqual([0, 0])
    })

    it("retains unread counts when the latest message is outgoing", () => {
        const outgoing = makeMessage({
            id: 2,
            sender: me,
            recipient: jordan,
        })

        const incoming = makeMessage({
            id: 1,
            sender: jordan,
            recipient: me,
            isRead: false,
        })

        const result = groupConversations(
            [outgoing, incoming],
            MY_ID
        )

        expect(result[0].last).toBe(outgoing)
        expect(result[0].unread).toBe(1)
    })
})

// --------------------------------------------------
// Conversation timestamps - 8 tests
// --------------------------------------------------

describe("conversationTime", () => {

    beforeEach(() => {
        vi.useFakeTimers()

        // Wednesday, December 2, 2026 at noon.
        vi.setSystemTime(
            new Date(2026, 11, 2, 12, 0)
        )
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it("displays the formatted time for a message sent today", () => {
        const timestamp = localTimestamp(
            2026, 12, 2, 9, 42
        )

        expect(
            conversationTime(timestamp)
        ).toBe(formatTime(timestamp))
    })

    it("displays the formatted time for a message at today's midnight", () => {
        const timestamp = localTimestamp(
            2026, 12, 2, 0, 0
        )

        expect(
            conversationTime(timestamp)
        ).toBe(formatTime(timestamp))
    })

    it("displays the weekday for yesterday", () => {
        const timestamp = localTimestamp(
            2026, 12, 1
        )

        expect(
            conversationTime(timestamp)
        ).toBe("Tue")
    })

    it("displays the weekday for a message two days ago", () => {
        const timestamp = localTimestamp(
            2026, 11, 30
        )

        expect(
            conversationTime(timestamp)
        ).toBe("Mon")
    })

    it("displays the weekday at the six-day boundary", () => {
        const timestamp = localTimestamp(
            2026, 11, 26, 0, 0
        )

        expect(
            conversationTime(timestamp)
        ).toBe("Thu")
    })

    it("displays the month and day for a message seven days ago", () => {
        const timestamp = localTimestamp(
            2026, 11, 25
        )

        expect(
            conversationTime(timestamp)
        ).toBe("Nov 25")
    })

    it("displays the month and day for an older message", () => {
        const timestamp = localTimestamp(
            2026, 11, 3
        )

        expect(
            conversationTime(timestamp)
        ).toBe("Nov 3")
    })

    it("displays the month and day for a message from a previous year", () => {
        const timestamp = localTimestamp(
            2025, 12, 15
        )

        expect(
            conversationTime(timestamp)
        ).toBe("Dec 15")
    })
})

// --------------------------------------------------
// Daily message labels - 7 tests
// --------------------------------------------------

describe("dayLabel", () => {

    beforeEach(() => {
        vi.useFakeTimers()

        vi.setSystemTime(
            new Date(2026, 11, 2, 12, 0)
        )
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it("returns Today for a message sent today", () => {
        expect(
            dayLabel(
                localTimestamp(2026, 12, 2, 9, 30)
            )
        ).toBe("Today")
    })

    it("returns Today at the start of the current day", () => {
        expect(
            dayLabel(
                localTimestamp(2026, 12, 2, 0, 0)
            )
        ).toBe("Today")
    })

    it("returns Yesterday for a message sent yesterday", () => {
        expect(
            dayLabel(
                localTimestamp(2026, 12, 1)
            )
        ).toBe("Yesterday")
    })

    it("returns Yesterday immediately before today's midnight", () => {
        expect(
            dayLabel(
                localTimestamp(2026, 12, 1, 23, 59)
            )
        ).toBe("Yesterday")
    })

    it("uses the formatted date for messages older than yesterday", () => {
        const timestamp = localTimestamp(
            2026, 11, 30
        )

        expect(
            dayLabel(timestamp)
        ).toBe(formatDay(timestamp))
    })

    it("handles Yesterday across a month boundary", () => {
        vi.setSystemTime(
            new Date(2026, 11, 1, 12, 0)
        )

        expect(
            dayLabel(
                localTimestamp(2026, 11, 30)
            )
        ).toBe("Yesterday")
    })

    it("handles Yesterday across a year boundary", () => {
        vi.setSystemTime(
            new Date(2027, 0, 1, 12, 0)
        )

        expect(
            dayLabel(
                localTimestamp(2026, 12, 31)
            )
        ).toBe("Yesterday")
    })
})

// --------------------------------------------------
// Message-read event - 1 test
// --------------------------------------------------

describe("MESSAGES_READ_EVENT", () => {

    it("exports the expected message-read event name", () => {
        expect(
            MESSAGES_READ_EVENT
        ).toBe("ridehub:messages-read")
    })
})
