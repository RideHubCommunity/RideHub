import { Star } from "lucide-react"

// Screen readers hear the full sentence from aria-label instead
export default function Rating({ value, count }) {
    if (!count) {
        return <span className="text-xs text-[#8a8a8a]">No reviews yet</span>
    }

    const rounded = value.toFixed(1)
    return (
        <span
            role="img"
            aria-label={`Rated ${rounded} out of 5 from ${count} review${count === 1 ? "" : "s"}`}
            className="inline-flex shrink-0 items-center gap-1 text-sm"
        >
            <Star aria-hidden="true" className="size-4 fill-[#d9b26f] text-[#d9b26f]" />
            <span className="font-semibold">{rounded}</span>
            <span className="text-xs text-[#8a8a8a]">({count})</span>
        </span>
    )
}