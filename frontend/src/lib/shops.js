import { formatMoney } from "@/lib/format"

// The Find a Mechanic filters before anything is chosen.
export const EMPTY_SHOP_FILTERS = { search: "", location: "", service: "", rating: "", date: "" }

// "Honda, Yamaha, Kawasaki" -> ["Honda", "Yamaha", "Kawasaki"]
export function splitList(text) {
    return (text ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
}

// A service's price the way the shop priced it.
export function formatServicePrice(service) {
    if (service.price == null) return "Ask for a quote"

    const amount = formatMoney(service.price)
    if (service.pricing_type === "starting_at") return `From ${amount}`
    if (service.pricing_type === "hourly") return `${amount}/hr`
    return amount
}

// Search by shop name or supported brand. this runs on the shops already loaded.
export function matchesShopSearch(shop, searchText) {
    const query = searchText.trim().toLowerCase()
    if (!query) return true

    return [shop.business_name, shop.supported_brands ?? ""].some((value) =>
        value.toLowerCase().includes(query)
    )
}