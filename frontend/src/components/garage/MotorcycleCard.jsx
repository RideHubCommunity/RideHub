import { Bike } from "lucide-react"
import { useState } from "react"

// Only show photos from normal web addresses. Anything else (or a link that fails to load) falls back to the bike icon
function isWebAddress(url) {
    return /^https?:\/\//i.test(url ?? "")
}

export default function MotorcycleCard({ motorcycle }) {
    const { make, model, year, mileage, image_url: imageUrl } = motorcycle
    const [imageFailed, setImageFailed] = useState(false)
    const showImage = isWebAddress(imageUrl) && !imageFailed

    return (
        <article className="grid h-full border border-white/10 bg-[#111111] sm:grid-cols-2">
            {showImage ? (
                <img
                    src={imageUrl}
                    alt={`${year} ${make} ${model}`}
                    loading="lazy"
                    onError={() => setImageFailed(true)}
                    className="aspect-[4/3] size-full object-cover sm:aspect-auto sm:min-h-64"
                />
            ) : (
                <div
                    aria-hidden="true"
                    className="grid aspect-[4/3] place-items-center bg-[#0b0b0b] text-[#3a3a3a] sm:aspect-auto sm:min-h-64"
                >
                    <Bike className="size-16" />
                </div>
            )}

            <div className="flex flex-col p-6">
                <p className="text-xs font-semibold tracking-[0.2em] text-[#a1a1a1]">{year}</p>
                <h2 className="mt-2 text-2xl font-semibold">
                    {make} {model}
                </h2>

                <dl className="mt-6 border-t border-white/10 pt-4">
                    <dt className="text-xs text-[#8a8a8a]">Current mileage</dt>
                    {/* The backend stores distances in kms */}
                    <dd className="mt-1 text-sm">{mileage.toLocaleString()} km</dd>
                </dl>
            </div>
        </article>
    )
}