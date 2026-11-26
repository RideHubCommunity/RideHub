// The backend's four listing conditions, as people read them.
export const CONDITIONS = [
    { value: "new", label: "New" },
    { value: "like_new", label: "Like new" },
    { value: "good", label: "Good" },
    { value: "fair", label: "Fair" },
]

export function conditionLabel(value) {
    return CONDITIONS.find((condition) => condition.value === value)?.label ?? value
}

// Price filter choices. A missing min or max means "no limit on that side".
export const PRICE_RANGES = [
    { value: "any", label: "Any price" },
    { value: "under-100", label: "Under $100", max: 100 },
    { value: "100-300", label: "$100 – $300", min: 100, max: 300 },
    { value: "300-600", label: "$300 – $600", min: 300, max: 600 },
    { value: "over-600", label: "Over $600", min: 600 },
]

export const SORTS = [
    { value: "newest", label: "Recently listed" },
    { value: "price_asc", label: "Price: low to high" },
    { value: "price_desc", label: "Price: high to low" },
]

// Suggestions for the free-text category field when selling.
export const COMMON_CATEGORIES = [
    "Parts",
    "Exhaust",
    "Protection",
    "Lighting",
    "Seats",
    "Tyres",
    "Oil",
    "Tools",
    "Helmets",
    "Gear",
    "Accessories",
]

export const EMPTY_MARKET_FILTERS = { search: "", category: "", condition: "", price: "any", sort: "newest" }

// The applied filters as query parameters for GET /marketplace. Empty ones are left out.
export function toListingParams(filters) {
    const params = { sort: filters.sort }
    const search = filters.search.trim()
    const range = PRICE_RANGES.find((item) => item.value === filters.price)

    if (search) params.search = search
    if (filters.category) params.category = filters.category
    if (filters.condition) params.condition = filters.condition
    if (range?.min != null) params.min_price = range.min
    if (range?.max != null) params.max_price = range.max
    return params
}

// True when nothing narrows the list, so it shows every category.
export function isUnfiltered(filters) {
    return !filters.search.trim() && !filters.category && !filters.condition && filters.price === "any"
}