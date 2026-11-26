import { api } from "@/api/client"

// The backend sends long lists in pages of up to 100 items, with the full count in the X-Total-Count header. 

// This asks for page after page until it has every item, then returns them as one list.
export async function fetchAllPages(path, params = {}) {
    const items = []

    for (let page = 1; ; page += 1) {
        const response = await api.get(path, { params: { ...params, page, limit: 100 } })
        items.push(...response.data)

        const total = Number(response.headers["x-total-count"] ?? items.length)
        if (items.length >= total || response.data.length === 0) {
            return items
        }
    }
}