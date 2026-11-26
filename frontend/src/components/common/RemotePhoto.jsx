import { useState } from "react"

// Only show photos from normal web addresses.
function isWebAddress(url) {
    return /^https?:\/\//i.test(url ?? "")
}

// A photo from a link stored in the database, with an icon instead when the link is missing, unsafe, or fails to load
export default function RemotePhoto({ src, alt, Fallback, className = "" }) {
    // Remember which link failed, so a new link gets a fresh try.
    const [failedSrc, setFailedSrc] = useState(null)

    if (isWebAddress(src) && failedSrc !== src) {
        return (
            <img
                src={src}
                alt={alt}
                loading="lazy"
                onError={() => setFailedSrc(src)}
                className={`size-full object-cover ${className}`}
            />
        )
    }

    return (
        <div
            aria-hidden="true"
            className={`grid place-items-center bg-[#0b0b0b] text-[#3a3a3a] ${className}`}
        >
            <Fallback className="size-14" />
        </div>
    )
}