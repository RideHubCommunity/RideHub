import { Heart, ImageOff, MessageCircle } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import Initials from "@/components/common/Initials"
import RemotePhoto from "@/components/common/RemotePhoto"
import CommentSection from "@/components/community/CommentSection"
import PostEditForm from "@/components/community/PostEditForm"
import { Button } from "@/components/ui/button"
import { timeAgo } from "@/lib/timeAgo"

const ghostButtonClass = "rounded-none text-[#a1a1a1] hover:bg-white/5 hover:text-white"

function plural(count, word) {
    return `${count} ${word}${count === 1 ? "" : "s"}`
}

// One post in the feed

// reacted = true or false once we know this user's reaction, and undefined before (the backend doesn't say whose reactions a post has, so we only learn it from a click).
export default function PostCard({ post, currentUser, reacted, onReactedChange, onPostChange, onDelete, highlighted }) {
    const navigate = useNavigate()
    const [editing, setEditing] = useState(false)
    const [showComments, setShowComments] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")

    const { author } = post
    const isOwn = currentUser?.id === post.user_id
    
    async function toggleAppreciate() {
        if (!currentUser) {
            navigate("/login", { state: { from: "/community" } })
            return
        }

        setBusy(true)
        setError("")
        try {
            if (reacted) {
                await api.delete(`/posts/${post.id}/reactions`)
                onReactedChange(post.id, false)
            } else {
                // Sending it again just replaces the old one, so this never counts twice.
                await api.post(`/posts/${post.id}/reactions`, { reaction_type: "like" })
                onReactedChange(post.id, true)
            }

            // Ask for the post again to get the real new count.
            const response = await api.get(`/posts/${post.id}`)
            onPostChange(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setBusy(false)
        }
    }

    function handleSaved(updated) {
        onPostChange(updated)
        setEditing(false)
    }

    return (
        <article
            id={`post-${post.id}`}
            aria-labelledby={`post-${post.id}-author`}
            className={`border bg-[#111111] ${highlighted ? "border-[#a5444c]" : "border-white/10"}`}
        >
            <div className="grid gap-4 p-5">
                <div className="flex items-start gap-3">
                    <Initials name={author.display_name} />
                    <div className="min-w-0 flex-1">
                        <h2 id={`post-${post.id}-author`} className="font-semibold">
                            {author.display_name}
                        </h2>
                        <p className="text-xs text-[#8a8a8a]">
                            {author.role === "shop" ? "Mechanic shop" : "Rider"} ·{" "}
                            <time dateTime={post.created_at}>{timeAgo(post.created_at)}</time>
                        </p>
                    </div>
                    {isOwn && !editing && (
                        <div className="flex gap-1">
                            <Button variant="ghost" size="sm" className={ghostButtonClass} onClick={() => setEditing(true)}>
                                Edit
                                <span className="sr-only"> your post</span>
                            </Button>
                            <Button variant="ghost" size="sm" className={ghostButtonClass} onClick={() => onDelete(post)}>
                                Delete
                                <span className="sr-only"> your post</span>
                            </Button>
                        </div>
                    )}
                </div>

                {editing ? (
                    <PostEditForm post={post} onSaved={handleSaved} onCancel={() => setEditing(false)} />
                ) : (
                    <p className="whitespace-pre-line">{post.content}</p>
                )}
            </div>

            {!editing && post.image_url && (
                <div className="aspect-[3/2] bg-black">
                    <RemotePhoto
                        src={post.image_url}
                        alt={`Photo shared by ${author.display_name}`}
                        Fallback={ImageOff}
                        className="size-full"
                    />
                </div>
            )}

            <div className="px-5 pb-4">
                <p className="flex justify-between py-3 text-xs text-[#8a8a8a]">
                    <span>{plural(post.reaction_count, "appreciation")}</span>
                    <span>{plural(post.comment_count, "comment")}</span>
                </p>

                <div className="flex gap-2 border-t border-white/10 pt-2">
                    <Button
                        variant="ghost"
                        aria-pressed={Boolean(reacted)}
                        disabled={busy}
                        onClick={toggleAppreciate}
                        className={`${ghostButtonClass} ${reacted ? "text-[#e0787f]" : ""}`}
                    >
                        <Heart aria-hidden="true" className={reacted ? "fill-[#e0787f]" : ""} />
                        {reacted ? "Appreciated" : "Appreciate"}
                    </Button>
                    <Button
                        variant="ghost"
                        aria-expanded={showComments}
                        onClick={() => setShowComments((current) => !current)}
                        className={ghostButtonClass}
                    >
                        <MessageCircle aria-hidden="true" />
                        {showComments ? "Hide comments" : "Comments"}
                    </Button>
                </div>

                {error && (
                    <p role="alert" className="pt-2 text-sm text-[#e0787f]">
                        {error}
                    </p>
                )}

                {showComments && (
                    <CommentSection
                        post={post}
                        currentUser={currentUser}
                        onCommentAdded={() => onPostChange({ ...post, comment_count: post.comment_count + 1 })}
                    />
                )}
            </div>
        </article>
    )
}