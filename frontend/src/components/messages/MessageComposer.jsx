import { SendHorizontal, X } from "lucide-react"
import { useState } from "react"

import { getErrorMessage } from "@/api/client"

// The "Write a message…" box. `listing` is the marketplace listing the message is about, if any


// onSend(text) sends it and throws if that fails, so the text stays for another try.
export default function MessageComposer({ listing, onRemoveListing, onSend }) {
    const [text, setText] = useState("")
    const [sending, setSending] = useState(false)
    const [error, setError] = useState("")

    async function handleSubmit(event) {
        event.preventDefault()

        const content = text.trim()
        if (!content) return

        setSending(true)
        setError("")
        try {
            await onSend(content)
            setText("")
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setSending(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-2 border-t border-white/10 p-4">
            {listing && (
                <p className="flex items-center justify-between gap-2 bg-white/5 px-3 py-2 text-xs text-[#b8b7b2]">
                    <span className="truncate">
                        About: <span className="font-semibold text-[#e8e5dc]">{listing.title}</span>
                    </span>
                    <button
                        type="button"
                        onClick={onRemoveListing}
                        aria-label="Don't attach this listing"
                        className="grid size-6 shrink-0 place-items-center hover:text-[#e8e5dc]"
                    >
                        <X aria-hidden="true" className="size-4" />
                    </button>
                </p>
            )}

            <div className="flex items-center border border-white/10 bg-[#0b0b0b] focus-within:border-[#a5444c]">
                <label htmlFor="message-text" className="sr-only">
                    Write a message
                </label>
                <input
                    id="message-text"
                    autoComplete="off"
                    placeholder="Write a message…"
                    className="h-12 min-w-0 flex-1 bg-transparent px-4 text-sm outline-none placeholder:text-[#6f6f6f]"
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                />
                <button
                    type="submit"
                    disabled={sending || !text.trim()}
                    aria-label="Send message"
                    className="grid size-12 shrink-0 place-items-center text-[#a1a1a1] hover:text-[#e8e5dc] disabled:opacity-40"
                >
                    <SendHorizontal aria-hidden="true" className="size-5" />
                </button>
            </div>

            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}
        </form>
    )
}