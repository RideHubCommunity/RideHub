import { Search } from "lucide-react"

import PersonAvatar from "@/components/messages/PersonAvatar"
import { conversationTime } from "@/lib/messages"

// The left side of Messages: a search box and one row per conversation, newest first.
export default function ConversationList({ conversations, selectedId, myId, search, onSearch, onSelect }) {
    const query = search.trim().toLowerCase()
    const shown = query
        ? conversations.filter((item) => item.other.display_name.toLowerCase().includes(query))
        : conversations

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="grid gap-4 border-b border-white/10 p-4">
                <h1 className="text-3xl font-semibold uppercase italic tracking-tight">Messages</h1>
                <div className="flex items-center gap-2 border border-white/10 bg-[#0b0b0b] px-3 focus-within:border-[#a5444c]">
                    <Search aria-hidden="true" className="size-4 shrink-0 text-[#8a8a8a]" />
                    <label htmlFor="conversation-search" className="sr-only">
                        Search conversations
                    </label>
                    <input
                        id="conversation-search"
                        type="search"
                        placeholder="Search conversations"
                        className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#6f6f6f]"
                        value={search}
                        onChange={(event) => onSearch(event.target.value)}
                    />
                </div>
            </div>

            {shown.length === 0 ? (
                <p className="p-4 text-sm text-[#8a8a8a]">
                    {conversations.length === 0
                        ? "No conversations yet. Start one with “Message seller” on a Marketplace listing."
                        : "No conversations match."}
                </p>
            ) : (
                <ul className="min-h-0 flex-1 overflow-y-auto">
                    {shown.map(({ other, last, unread }) => {
                        const selected = other.id === selectedId
                        const preview = last ? `${last.sender_id === myId ? "You: " : ""}${last.content}` : "New conversation"

                        return (
                            <li key={other.id}>
                                <button
                                    type="button"
                                    onClick={() => onSelect(other.id)}
                                    aria-current={selected ? "true" : undefined}
                                    className={`flex w-full items-center gap-3 border-l-2 px-4 py-3 text-left ${
                                        selected ? "border-[#a5444c] bg-white/5" : "border-transparent hover:bg-white/5"
                                    }`}
                                >
                                    <PersonAvatar person={other} />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex justify-between gap-2">
                                            <span className="truncate text-sm font-semibold">{other.display_name}</span>
                                            {last && (
                                                <span className="shrink-0 text-xs text-[#8a8a8a]">
                                                    {conversationTime(last.created_at)}
                                                </span>
                                            )}
                                        </span>
                                        <span className="mt-0.5 flex items-center justify-between gap-2">
                                            <span className={`truncate text-xs ${unread ? "text-[#e8e5dc]" : "text-[#8a8a8a]"}`}>
                                                {preview}
                                            </span>
                                            {unread > 0 && (
                                                <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-[#842830] px-1.5 text-[10px] font-semibold">
                                                    {unread}
                                                    <span className="sr-only"> unread</span>
                                                </span>
                                            )}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}
        </div>
    )
}