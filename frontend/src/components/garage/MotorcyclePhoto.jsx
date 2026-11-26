import { Bike } from "lucide-react"
import { useState } from "react"

// Only show photos from normal web addresses. Anything else (or a link that fails to load) shows the bike icon instead.
function isWebAddress(url) {
    return /^https?:\/\//i.test(url ?? "")
}

// The motorcycle's photo, or a bike icon
export default function MotorcyclePhoto({ motorcycle, className = "" }) {
    const { image_url: imageUrl, year, make, model } = motorcycle

    // Remember which link failed, so a new link (after an edit) gets a fresh try.
    const [failedUrl, setFailedUrl] = useState(null)
    const showImage = isWebAddress(imageUrl) && failedUrl !== imageUrl

    if (showImage) {
        return (
            <img
                src={imageUrl}
                alt={`${year} ${make} ${model}`}
                loading="lazy"
                onError={() => setFailedUrl(imageUrl)}
                className={`size-full object-cover ${className}`}
            />
        )
    }

    return (
        <div
            aria-hidden="true"
            className={`grid place-items-center bg-[#0b0b0b] text-[#3a3a3a] ${className}`}
        >
            <Bike className="size-16" />
        </div>
    )
}