import { useEffect, useState } from "react"

import { api, getErrorMessage } from "@/api/client"
import Stars from "@/components/common/Stars"
import { Button } from "@/components/ui/button"
import { localDateKey } from "@/lib/datetime"
import { formatDate } from "@/lib/format"

const REVIEWS_PER_PAGE = 10

// One page of reviews (newest first) and how many there are in total.
async function fetchReviewPage(shopId, page) {
    const response = await api.get(`/shops/${shopId}/reviews`, { params: { page, limit: REVIEWS_PER_PAGE } })
    return {
        reviews: response.data,
        total: Number(response.headers["x-total-count"] ?? response.data.length),
    }
}

// The shop's reviews, ten at a time, with "Show more reviews" for the rest.
export default function ReviewList({ shopId }) {
    const [state, setState] = useState({ status: "loading" })
    const [loadingMore, setLoadingMore] = useState(false)
    const [moreError, setMoreError] = useState("")

    useEffect(() => {
        let cancelled = false

        fetchReviewPage(shopId, 1)
            .then(({ reviews, total }) => {
                if (!cancelled) setState({ status: "ready", reviews, total, page: 1 })
            })
            .catch((error) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [shopId])

    async function showMore() {
        setLoadingMore(true)
        setMoreError("")

        try {
            const nextPage = state.page + 1
            const { reviews } = await fetchReviewPage(shopId, nextPage)
            setState((current) => ({ ...current, reviews: [...current.reviews, ...reviews], page: nextPage }))
        } catch (error) {
            setMoreError(getErrorMessage(error))
        } finally {
            setLoadingMore(false)
        }
    }

    if (state.status === "loading") {
        return (
            <p role="status" className="text-sm text-[#a1a1a1]">
                Loading reviews…
            </p>
        )
    }

    if (state.status === "error") {
        return (
            <p role="alert" className="text-sm text-[#e0787f]">
                {state.message}
            </p>
        )
    }

    if (state.reviews.length === 0) {
        return <p className="text-sm text-[#8a8a8a]">No reviews yet. Riders can review a job once it's completed.</p>
    }

    return (
        <div className="grid gap-4">
            <ul className="divide-y divide-white/10">
                {state.reviews.map((review) => (
                    <li key={review.id} className="grid gap-1.5 py-4">
                        <Stars rating={review.rating} />
                        {review.comment && <p className="whitespace-pre-line text-sm">“{review.comment}”</p>}
                        <p className="text-xs text-[#8a8a8a]">
                            — {review.rider.display_name} · {formatDate(localDateKey(review.created_at))}
                        </p>
                    </li>
                ))}
            </ul>

            {moreError && (
                <p role="alert" className="text-sm text-[#e0787f]">
                    {moreError}
                </p>
            )}
            {state.reviews.length < state.total && (
                <Button
                    variant="outline"
                    onClick={showMore}
                    disabled={loadingMore}
                    className="h-10 justify-self-start rounded-none border-white/20 bg-transparent px-4 hover:bg-white/10 hover:text-white"
                >
                    {loadingMore ? "Loading…" : `Show more reviews (${state.total - state.reviews.length} left)`}
                </Button>
            )}
        </div>
    )
}