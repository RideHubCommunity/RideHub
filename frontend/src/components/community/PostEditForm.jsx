import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"

// Edits a post in place, inside its card.
export default function PostEditForm({ post, onSaved, onCancel }) {
    const [content, setContent] = useState(post.content)
    const [imageUrl, setImageUrl] = useState(post.image_url ?? "")
    const [error, setError] = useState("")
    const [saving, setSaving] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()

        const text = content.trim()
        if (!text) {
            setError("A post can't be empty.")
            return
        }

        setError("")
        setSaving(true)
        try {
            // An emptied photo link is sent as null, which removes the photo.
            const response = await api.put(`/posts/${post.id}`, { content: text, image_url: imageUrl.trim() || null })
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSaving(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-4">
            <FormField
                id={`edit-post-${post.id}`}
                name="content"
                label="Post text"
                multiline
                value={content}
                onChange={(event) => setContent(event.target.value)}
            />
            <FormField
                id={`edit-post-photo-${post.id}`}
                name="image_url"
                label="Photo link (optional)"
                type="url"
                placeholder="https://…"
                maxLength={2048}
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
            />

            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}

            <div className="flex gap-3">
                <Button type="submit" disabled={saving} className="h-10 rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]">
                    {saving ? "Saving…" : "Save"}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    onClick={onCancel}
                    className="h-10 rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"
                >
                    Cancel
                </Button>
            </div>
        </form>
    )
}