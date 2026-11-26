import { Camera } from "lucide-react"
import { useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"

// The "share something" box at the top of the feed. Members only.
export default function PostComposer({ onPosted }) {
    const [content, setContent] = useState("")
    const [imageUrl, setImageUrl] = useState("")
    const [showPhoto, setShowPhoto] = useState(false)
    const [error, setError] = useState("")
    const [sending, setSending] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()

        const text = content.trim()
        if (!text) {
            setError("Write something first.")
            return
        }

        setError("")
        setSending(true)

        const body = { content: text }
        const link = imageUrl.trim()
        if (link) body.image_url = link

        try {
            const response = await api.post("/posts", body)
            setContent("")
            setImageUrl("")
            setShowPhoto(false)
            onPosted(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setSending(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-4 border border-white/10 bg-[#111111] p-5">
            <FormField
                id="new-post"
                name="content"
                label="Share with the community"
                multiline
                placeholder="Share a ride, a question, or what's happening in the garage…"
                value={content}
                onChange={(event) => setContent(event.target.value)}
            />

            {showPhoto && (
                <FormField
                    id="new-post-photo"
                    name="image_url"
                    label="Photo link"
                    type="url"
                    placeholder="https://…"
                    hint="A link to a photo that's already online."
                    maxLength={2048}
                    value={imageUrl}
                    onChange={(event) => setImageUrl(event.target.value)}
                />
            )}

            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                <Button
                    type="button"
                    variant="ghost"
                    aria-expanded={showPhoto}
                    onClick={() => setShowPhoto((current) => !current)}
                    className="rounded-none text-[#a1a1a1] hover:bg-white/5 hover:text-white"
                >
                    <Camera aria-hidden="true" />
                    Photo
                </Button>
                <Button
                    type="submit"
                    disabled={sending}
                    className="h-11 rounded-none bg-[#842830] px-6 text-white hover:bg-[#9b303a]"
                >
                    {sending ? "Posting…" : "Post"}
                </Button>
            </div>
        </form>
    )
}