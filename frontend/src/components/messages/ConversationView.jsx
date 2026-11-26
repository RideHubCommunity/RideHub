import { ArrowLeft, CalendarDays } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import StatusBadge from "@/components/appointments/StatusBadge"
import MessageComposer from "@/components/messages/MessageComposer"
import PersonAvatar from "@/components/messages/PersonAvatar"
import { Button } from "@/components/ui/button"
import { appointmentStart, isActive } from "@/lib/appointments"
import { formatDay, formatTime, localDateKey } from "@/lib/datetime"
import { dayLabel } from "@/lib/messages"

// One conversation, oldest message first. 

//Listing titles are looked up once and kept in cache, because messages only carry the listing's id
async function loadConversation(otherId, cache) {
    const messages = [...(await fetchAllPages("/messages", { other_user_id: otherId }))].reverse()

    const missing = [...new Set(messages.map((message) => message.listing_id))].filter(
        (id) => id != null && !(id in cache)
    )
    const titles = await Promise.all(
        missing.map((id) =>
            api
                .get(`/marketplace/${id}`)
                .then((response) => response.data.title)
                .catch(() => null)
        )
    )
    missing.forEach((id, index) => {
        cache[id] = titles[index]
    })

    return { messages, titles: { ...cache } }
}

// tick changes every so often, which loads the conversation again so new replies show up. starterListing is attached to the first message when we came from "Message seller".
export default function ConversationView({ myId, myRole, other, starterListing, tick, onSent, onRead, onBack }) {
    const [state, setState] = useState({ status: "loading" })
    const [titles, setTitles] = useState({})
    const [attached, setAttached] = useState(starterListing ?? null)
    const [appointment, setAppointment] = useState(null)
    const titleCache = useRef({})
    const listRef = useRef(null)

    useEffect(() => {
        let cancelled = false

        loadConversation(other.id, titleCache.current)
            .then(({ messages, titles: found }) => {
                if (cancelled) return
                setState({ status: "ready", messages })
                setTitles(found)

                // Opening the conversation counts as reading their messages.
                if (messages.some((message) => message.sender_id === other.id && !message.is_read)) {
                    api.put("/messages/read", { other_user_id: other.id })
                        .then(() => onRead(other.id))
                        .catch(() => {
                            // They stay marked unread; the next load tries again.
                        })
                }
            })
            .catch((err) => {
                // A failed background reload keeps the messages already on screen.
                if (!cancelled) setState((current) => (current.status === "ready" ? current : { status: "error", message: getErrorMessage(err) }))
            })

        return () => {
            cancelled = true
        }
    }, [other.id, tick, onRead])

    // A rider and a shop may have an open appointment together, like the Figma's banner.
    useEffect(() => {
        if (myRole === other.role) return
        let cancelled = false

        fetchAllPages("/appointments/me")
            .then((appointments) => {
                const shared = appointments.filter(
                    (item) =>
                        isActive(item) && (myRole === "shop" ? item.rider.user_id : item.shop.user_id) === other.id
                )
                if (!cancelled) setAppointment(shared[0] ?? null)
            })
            .catch(() => {
                // The banner is a nice extra; without it the conversation still works.
            })

        return () => {
            cancelled = true
        }
    }, [other.id, other.role, myRole])

    // Keep the newest message in view.
    const messageCount = state.status === "ready" ? state.messages.length : 0
    useEffect(() => {
        const list = listRef.current
        if (list) list.scrollTop = list.scrollHeight
    }, [messageCount])

    async function send(content) {
        const body = { recipient_id: other.id, content }
        if (attached) body.listing_id = attached.id

        const response = await api.post("/messages", body)
        if (attached) {
            titleCache.current[attached.id] = attached.title
            setTitles((current) => ({ ...current, [attached.id]: attached.title }))
        }
        setState((current) => ({
            status: "ready",
            messages: [...(current.status === "ready" ? current.messages : []), response.data],
        }))
        setAttached(null)
        onSent(response.data)
    }

    const appointmentLink =
        myRole === "shop"
            ? appointment?.status === "pending"
                ? "/workshop/bookings"
                : "/workshop/schedule"
            : "/rider/appointments"

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center gap-3 border-b border-white/10 p-4">
                <button
                    type="button"
                    onClick={onBack}
                    aria-label="Back to conversations"
                    className="grid size-9 place-items-center text-[#a1a1a1] hover:text-[#e8e5dc] md:hidden"
                >
                    <ArrowLeft aria-hidden="true" className="size-5" />
                </button>
                <PersonAvatar person={other} />
                <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold">{other.display_name}</h2>
                    <p className="text-xs text-[#8a8a8a]">{other.role === "shop" ? "Mechanic shop" : "Rider"}</p>
                </div>
                {myRole === "rider" && other.role === "shop" && (
                    <Button
                        asChild
                        variant="outline"
                        className="h-10 rounded-none border-white/20 bg-transparent px-4 hover:bg-white/10 hover:text-white"
                    >
                        <Link to="/mechanics">
                            <CalendarDays aria-hidden="true" />
                            Book on Find a Mechanic
                        </Link>
                    </Button>
                )}
            </div>

            {appointment && (
                <Link
                    to={appointmentLink}
                    className="mx-4 mt-4 flex items-center gap-3 border border-white/10 bg-white/5 px-4 py-3 text-sm hover:bg-white/10"
                >
                    <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1">
                        <span className="block text-xs text-[#8a8a8a]">Appointment</span>
                        <span className="font-semibold">
                            {appointment.service.name} · {formatDay(appointmentStart(appointment))},{" "}
                            {formatTime(appointmentStart(appointment))}
                        </span>
                    </span>
                    <StatusBadge status={appointment.status} />
                </Link>
            )}

            <div
                ref={listRef}
                role="log"
                aria-label={`Conversation with ${other.display_name}`}
                className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
            >
                {state.status === "loading" && (
                    <p role="status" className="text-sm text-[#a1a1a1]">
                        Loading messages…
                    </p>
                )}
                {state.status === "error" && (
                    <p role="alert" className="text-sm text-[#e0787f]">
                        {state.message}
                    </p>
                )}
                {state.status === "ready" && state.messages.length === 0 && (
                    <p className="text-sm text-[#8a8a8a]">No messages yet. Say hello!</p>
                )}
                {state.status === "ready" && state.messages.length > 0 && (
                    <ol className="grid gap-2">
                        {state.messages.map((message, index) => {
                            const mine = message.sender_id === myId
                            const previous = state.messages[index - 1]
                            const newDay = !previous || localDateKey(previous.created_at) !== localDateKey(message.created_at)

                            return (
                                <li key={message.id} className="grid gap-1">
                                    {newDay && (
                                        <p className="py-3 text-center text-xs text-[#8a8a8a]">{dayLabel(message.created_at)}</p>
                                    )}
                                    {message.listing_id != null && (
                                        <p className={`text-xs text-[#8a8a8a] ${mine ? "text-right" : ""}`}>
                                            About: {titles[message.listing_id] ?? "a marketplace listing"}
                                        </p>
                                    )}
                                    <p
                                        className={`max-w-[75%] whitespace-pre-line px-4 py-2.5 text-sm ${
                                            mine ? "justify-self-end bg-[#e8e5dc] text-[#111111]" : "justify-self-start bg-white/10"
                                        }`}
                                    >
                                        <span className="sr-only">{mine ? "You" : other.display_name}: </span>
                                        {message.content}
                                    </p>
                                    <time
                                        dateTime={message.created_at}
                                        className={`text-[10px] text-[#6f6f6f] ${mine ? "text-right" : ""}`}
                                    >
                                        {formatTime(message.created_at)}
                                    </time>
                                </li>
                            )
                        })}
                    </ol>
                )}
            </div>

            <MessageComposer listing={attached} onRemoveListing={() => setAttached(null)} onSend={send} />
        </div>
    )
}