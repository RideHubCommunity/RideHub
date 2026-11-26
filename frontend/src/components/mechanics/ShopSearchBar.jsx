import { MapPin, Search } from "lucide-react"

// The search bar beside the Find a Mechanic title: shop or brand, and location


// It shares the filters' draft, so pressing Search (or Enter) applies everything at once.
export default function ShopSearchBar({ values, onChange, onApply }) {
    function updateField(event) {
        const { name, value } = event.target
        onChange({ ...values, [name]: value })
    }

    function handleSubmit(event) {
        event.preventDefault()
        onApply()
    }

    return (
        <form
            role="search"
            onSubmit={handleSubmit}
            className="grid w-full border border-white/10 bg-[#111111] focus-within:border-[#a5444c] sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] lg:max-w-2xl"
        >
            <label className="flex min-w-0 items-center gap-3 px-4">
                <Search aria-hidden="true" className="size-4 shrink-0 text-[#8a8a8a]" />
                <span className="sr-only">Shop or motorcycle brand</span>
                <input
                    name="search"
                    type="search"
                    placeholder="Shop or motorcycle brand"
                    className="h-14 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#6f6f6f]"
                    value={values.search}
                    onChange={updateField}
                />
            </label>
            <label className="flex min-w-0 items-center gap-3 border-t border-white/10 px-4 sm:border-l sm:border-t-0">
                <MapPin aria-hidden="true" className="size-4 shrink-0 text-[#8a8a8a]" />
                <span className="sr-only">Location</span>
                <input
                    name="location"
                    placeholder="City or area"
                    className="h-14 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#6f6f6f]"
                    value={values.location}
                    onChange={updateField}
                />
            </label>
            <button
                type="submit"
                className="h-14 border-t border-white/10 px-6 text-sm font-semibold hover:bg-white/5 sm:border-l sm:border-t-0"
            >
                Search
            </button>
        </form>
    )
}