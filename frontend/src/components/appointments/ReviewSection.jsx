import { Star } from "lucide-react"
import { useEffect, useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import FormField from "@/components/forms/FormField"
import { Button } from "@/components/ui/button"

const RATINGS = [1, 2, 3, 4, 5]
const sectionTitleClass = "border-b border-white/10 pb-2 text-lg font-semibold uppercase italic tracking-tight"

function starClass(filled) {
    return filled ? "fill-[#d9b26f] text-[#d9b26f]" : "text-[#5a5a5a]"
}

// Five stars made from radio buttons, so the keyboard (arrow keys) and screen readers treat them as one choice. The round radio dots are hidden.
function StarPicker({ value, onChange }) {
    return (
        <fieldset>
            <legend className="text-sm font-medium">Your rating</legend>
            <div className="mt-2 flex gap-1">
                {RATINGS.map((rating) => (
                    <label
                        key={rating}
                        className="cursor-pointer p-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#e8e5dc]"
                    >
                        <input
                            type="radio"
                            name="review-rating"
                            value={rating}
                            checked={value === rating}
                            onChange={() => onChange(rating)}
                            className="sr-only"
                        />
                        <Star aria-hidden="true" className={`size-7 ${starClass(rating <= value)}`} />
                        <span className="sr-only">{rating} out of 5</span>
                    </label>
                ))}
            </div>
        </fieldset>
    )
}

function ReviewForm({ appointment, onSaved }) {
    const [rating, setRating] = useState(0)
    const [comment, setComment] = useState("")
    const [error, setError] = useState("")
    const [sending, setSending] = useState(false)

    async function handleSubmit(event) {
        event.preventDefault()
        if (rating === 0) {
            setError("Choose a rating from 1 to 5 stars.")
            return
        }

        setError("")
        setSending(true)

        const request = { appointment_id: appointment.id, rating }
        const text = comment.trim()
        if (text) request.comment = text

        try {
            const response = await api.post(`/shops/${appointment.shop_id}/reviews`, request)
            onSaved(response.data)
        } catch (err) {
            setError(getErrorMessage(err))
            setSending(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-4">
            <StarPicker value={rating} onChange={setRating} />
            <FormField
                id="review-comment"
                name="comment"
                label="Comment (optional)"
                multiline
                placeholder="How did the service go?"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
            />

            {error && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {error}
                </p>
            )}

            <Button
                type="submit"
                disabled={sending}
                className="h-11 justify-self-start rounded-none bg-[#842830] px-5 text-white hover:bg-[#9b303a]"
            >
                {sending ? "Posting…" : "Post review"}
            </Button>
        </form>
    )
}

// For a completed appointment: show the rider's review, or a form to write one.
export default function ReviewSection({ appointment }) {
    const [state, setState] = useState({ status: "loading" })

    useEffect(() => {
        let cancelled = false

        // The backend has no "my review of this appointment" request
        
        // so look through the shop's reviews for the one with this appointment's id.
        fetchAllPages(`/shops/${appointment.shop_id}/reviews`)
            .then((reviews) => {
                const review = reviews.find((item) => item.appointment_id === appointment.id) ?? null
                if (!cancelled) setState({ status: "ready", review })
            })
            .catch((error) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [appointment.id, appointment.shop_id])

    let body
    if (state.status === "loading") {
        body = (
            <p role="status" className="text-sm text-[#a1a1a1]">
                Checking for your review…
            </p>
        )
    } else if (state.status === "error") {
        body = (
            <p role="alert" className="text-sm text-[#e0787f]">
                {state.message}
            </p>
        )
    } else if (state.review) {
        const { review } = state
        body = (
            <div className="grid gap-2">
                {state.posted && (
                    <p role="status" className="text-sm text-[#8fc79a]">
                        Thanks! Your review is posted.
                    </p>
                )}
                <div role="img" aria-label={`${review.rating} out of 5 stars`} className="flex gap-0.5">
                    {RATINGS.map((rating) => (
                        <Star
                            key={rating}
                            aria-hidden="true"
                            className={`size-5 ${starClass(rating <= review.rating)}`}
                        />
                    ))}
                </div>
                {review.comment && <p className="whitespace-pre-line text-sm text-[#b8b7b2]">{review.comment}</p>}
            </div>
        )
    } else {
        body = (
            <ReviewForm
                appointment={appointment}
                onSaved={(review) => setState({ status: "ready", review, posted: true })}
            />
        )
    }

    return (
        <section aria-labelledby="review-title" className="grid gap-3">
            <h3 id="review-title" className={sectionTitleClass}>
                Your review
            </h3>
            {body}
        </section>
    )
}