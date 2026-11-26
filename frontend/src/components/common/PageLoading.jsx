// Shown for a moment while a page's code downloads, the first time that page is opened
export default function PageLoading() {
    return (
        <p role="status" className="px-5 py-12 text-center text-sm text-[#a1a1a1]">
            Loading…
        </p>
    )
}