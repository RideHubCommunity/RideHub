import { useCallback, useEffect, useState } from "react"
import { useLocation, useSearchParams } from "react-router-dom"

import { getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { useAuth } from "@/auth/authContext"
import ConversationList from "@/components/messages/ConversationList"
import ConversationView from "@/components/messages/ConversationView"
import { Button } from "@/components/ui/button"
import { MESSAGES_READ_EVENT, groupConversations } from "@/lib/messages"

// The backend has no live updates, so the page asks for new messages this often.
const REFRESH_MS = 20 * 1000

export default function MessagesPage() {
    const { user } = useAuth()
    const location = useLocation()
    const [searchParams, setSearchParams] = useSearchParams()

    // Set when "Message seller" brought us here: who to write to, and which listing it's about.
    const [starter, setStarter] = useState(() => (location.state?.recipient ? location.state : null))
    const [inbox, setInbox] = useState({ status: "loading" })
    const [tick, setTick] = useState(0)
    const [search, setSearch] = useState("")

    useEffect(() => {
        const timer = setInterval(() => setTick((current) => current + 1), REFRESH_MS)
        return () => clearInterval(timer)
    }, [])

    useEffect(() => {
        let cancelled = false

        fetchAllPages("/messages")
            .then((messages) => {
                if (!cancelled) setInbox({ status: "ready", messages })
            })
            .catch((error) => {
                // A failed background reload keeps the inbox already on screen.
                if (!cancelled) {
                    setInbox((current) =>
                        current.status === "ready" ? current : { status: "error", message: getErrorMessage(error) }
                    )
                }
            })

        return () => {
            cancelled = true
        }
    }, [tick])

    // useCallback keeps the same function between renders, so the conversation doesn't reload for nothing.
    const markRead = useCallback((otherId) => {
        setInbox((current) =>
            current.status !== "ready"
                ? current
                : {
                      ...current,
                      messages: current.messages.map((message) =>
                          message.sender_id === otherId && !message.is_read ? { ...message, is_read: true } : message
                      ),
                  }
        )
                // Tell the sidebar badge to count again
                window.dispatchEvent(new Event(MESSAGES_READ_EVENT))
    }, [])

    function handleSent(message) {
        setInbox((current) => (current.status === "ready" ? { ...current, messages: [message, ...current.messages] } : current))
        // The listing was attached to that first message; later ones are plain.
        if (message.recipient_id === starter?.recipient.id) {
            setStarter((current) => (current ? { ...current, listing: null } : current))
        }
    }

    if (inbox.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading messages…
            </p>
        )
    }

    if (inbox.status === "error") {
        return (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{inbox.message}</p>
                <Button
                    onClick={() => {
                        setInbox({ status: "loading" })
                        setTick((current) => current + 1)
                    }}
                    variant="outline"
                    className="mt-4 rounded-none"
                >
                    Try again
                </Button>
            </div>
        )
    }

    const grouped = groupConversations(inbox.messages, user.id)
    // A brand-new conversation from "Message seller" has no messages yet, so add it at the top.
    const needsStarter = starter && !grouped.some((item) => item.other.id === starter.recipient.id)
    const conversations = needsStarter ? [{ other: starter.recipient, last: null, unread: 0 }, ...grouped] : grouped

    // ?with=<user id> picks the conversation, so it survives a refresh and the Back button


    // "?with=" (empty) means the list on phones.
    const selectedId = searchParams.has("with")
        ? Number(searchParams.get("with")) || null
        : (starter?.recipient.id ?? null)
    const selected = conversations.find((item) => item.other.id === selectedId) ?? null

    return (
        <div className="grid h-[75vh] min-h-[32rem] border border-white/10 bg-[#111111] md:grid-cols-[20rem_minmax(0,1fr)]">
            <div className={`min-h-0 border-white/10 md:flex md:flex-col md:border-r ${selected ? "hidden" : "flex flex-col"}`}>
                <ConversationList
                    conversations={conversations}
                    selectedId={selectedId}
                    myId={user.id}
                    search={search}
                    onSearch={setSearch}
                    onSelect={(id) => setSearchParams({ with: String(id) })}
                />
            </div>

            <div className={`min-h-0 md:flex md:flex-col ${selected ? "flex flex-col" : "hidden"}`}>
                {selected ? (
                    <ConversationView
                        key={selected.other.id}
                        myId={user.id}
                        myRole={user.role}
                        other={selected.other}
                        starterListing={starter?.recipient.id === selected.other.id ? starter.listing : null}
                        tick={tick}
                        onSent={handleSent}
                        onRead={markRead}
                        onBack={() => setSearchParams({ with: "" })}
                    />
                ) : (
                    <p className="m-auto p-6 text-sm text-[#8a8a8a]">Pick a conversation to read it.</p>
                )}
            </div>
        </div>
    )
}