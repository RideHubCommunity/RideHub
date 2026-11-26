import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"
import { initialsOf } from "@/lib/names"
import { timeAgo } from "@/lib/timeAgo"

// A post's comments (oldest first, like a conversation) and a box to add one


// Visitors can read them (writing one needs an account)
export default function CommentSection({ post, currentUser, onCommentAdded }) {
    const [state, setState] = useState({ status: "loading" })
    const [text, setText] = useState("")
    const [error, setError] = useState("")
    const [sending, setSending] = useState(false)

    useEffect(() => {
        let cancelled = false

        fetchAllPages(`/posts/${post.id}/comments`)
            .then((comments) => {
                if (!cancelled) setState({ status: "ready", comments })
            })
            .catch((err) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(err) })
            })

        return () => {
            cancelled = true
        }
    }, [post.id])

    async function handleSubmit(event) {
        event.preventDefault()

        const content = text.trim()
        if (!content) return

        setError("")
        setSending(true)
        try {
            const response = await api.post(`/posts/${post.id}/comments`, { content })
            setState((current) => ({ ...current, comments: [...current.comments, response.data] }))
            setText("")
            onCommentAdded()
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setSending(false)
        }
    }

    return (
        <div className="grid gap-4 pt-4">
            {state.status === "loading" && (
                <p role="status" className="text-sm text-[#a1a1a1]">
                    Loading comments…
                </p>
            )}
            {state.status === "error" && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {state.message}
                </p>
            )}
            {state.status === "ready" && state.comments.length === 0 && (
                <p className="text-sm text-[#8a8a8a]">No comments yet.</p>
            )}
            {state.status === "ready" && state.comments.length > 0 && (
                <ul className="grid gap-3">
                    {state.comments.map((comment) => (
                        <li key={comment.id} className="flex gap-3 text-sm">
                            <span
                                aria-hidden="true"
                                className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-[10px] font-semibold"
                            >
                                {initialsOf(comment.author.display_name)}
                            </span>
                            <div className="min-w-0">
                                <p>
                                    <span className="font-semibold">{comment.author.display_name}</span>{" "}
                                    <span className="text-xs text-[#8a8a8a]">· {timeAgo(comment.created_at)}</span>
                                </p>
                                <p className="mt-0.5 whitespace-pre-line text-[#b8b7b2]">{comment.content}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {currentUser ? (
                <form onSubmit={handleSubmit} className="grid gap-2">
                    <div className="flex items-end gap-2">
                        <FormField
                            id={`comment-${post.id}`}
                            name="content"
                            label="Add a comment"
                            placeholder="Write a comment…"
                            className="flex-1"
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                        />
                        <Button
                            type="submit"
                            disabled={sending || !text.trim()}
                            className="h-12 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]"
                        >
                            {sending ? "Sending…" : "Send"}
                        </Button>
                    </div>
                    {error && (
                        <p role="alert" className="text-sm text-[#e0787f]">
                            {error}
                        </p>
                    )}
                </form>
            ) : (
                <p className="text-sm text-[#8a8a8a]">
                    <Link to="/login" state={{ from: "/community" }} className="underline underline-offset-4">
                        Log in
                    </Link>{" "}
                    to join the conversation.
                </p>
            )}
        </div>
    )
}