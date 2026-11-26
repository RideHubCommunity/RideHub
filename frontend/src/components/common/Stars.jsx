import { Star } from "lucide-react"

const RATINGS = [1, 2, 3, 4, 5]

// A row of five stars with `rating` of them filled. Screen readers hear "4 out of 5 stars".
export default function Stars({ rating, className = "size-4" }) {
    return (
        <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex gap-0.5">
            {RATINGS.map((value) => (
                <Star
                    key={value}
                    aria-hidden="true"
                    className={`${className} ${value <= rating ? "fill-[#d9b26f] text-[#d9b26f]" : "text-[#5a5a5a]"}`}
                />
            ))}
        </span>
    )
}