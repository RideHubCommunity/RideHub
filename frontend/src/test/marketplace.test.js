
import { describe, expect, it } from "vitest"

import {
    CONDITIONS,
    conditionLabel,
    PRICE_RANGES,
    SORTS,
    COMMON_CATEGORIES,
    EMPTY_MARKET_FILTERS,
    toListingParams,
    isUnfiltered,
} from "@/lib/marketplace"

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function filters(overrides = {}) {
    return {
        ...EMPTY_MARKET_FILTERS,
        ...overrides,
    }
}

// --------------------------------------------------
// Conditions and conditionLabel - 8 tests
// --------------------------------------------------

describe("Marketplace conditions", () => {
    it("defines exactly four listing conditions", () => {
        expect(CONDITIONS).toHaveLength(4)
    })

    it("defines the expected backend condition values", () => {
        expect(
            CONDITIONS.map((item) => item.value)
        ).toEqual([
            "new",
            "like_new",
            "good",
            "fair",
        ])
    })

    it.each([
        ["new", "New"],
        ["like_new", "Like new"],
        ["good", "Good"],
        ["fair", "Fair"],
    ])("formats condition %s as %s", (value, label) => {
        expect(conditionLabel(value)).toBe(label)
    })

    it("returns an unknown condition unchanged", () => {
        expect(
            conditionLabel("refurbished")
        ).toBe("refurbished")
    })

    it("returns an empty condition unchanged", () => {
        expect(conditionLabel("")).toBe("")
    })
})

// --------------------------------------------------
// Price ranges - 6 tests
// --------------------------------------------------

describe("Marketplace price ranges", () => {
    it("defines exactly five price ranges", () => {
        expect(PRICE_RANGES).toHaveLength(5)
    })

    it("defines Any price without minimum or maximum limits", () => {
        expect(
            PRICE_RANGES.find(
                (item) => item.value === "any"
            )
        ).toEqual({
            value: "any",
            label: "Any price",
        })
    })

    it("defines Under $100 with only a maximum", () => {
        const range = PRICE_RANGES.find(
            (item) => item.value === "under-100"
        )

        expect(range.max).toBe(100)
        expect(range.min).toBeUndefined()
    })

    it("defines the $100 to $300 price range", () => {
        const range = PRICE_RANGES.find(
            (item) => item.value === "100-300"
        )

        expect(range.min).toBe(100)
        expect(range.max).toBe(300)
    })

    it("defines the $300 to $600 price range", () => {
        const range = PRICE_RANGES.find(
            (item) => item.value === "300-600"
        )

        expect(range.min).toBe(300)
        expect(range.max).toBe(600)
    })

    it("defines Over $600 with only a minimum", () => {
        const range = PRICE_RANGES.find(
            (item) => item.value === "over-600"
        )

        expect(range.min).toBe(600)
        expect(range.max).toBeUndefined()
    })
})

// --------------------------------------------------
// Sorting options - 4 tests
// --------------------------------------------------

describe("Marketplace sorting options", () => {
    it("defines exactly three sorting options", () => {
        expect(SORTS).toHaveLength(3)
    })

    it.each([
        ["newest", "Recently listed"],
        ["price_asc", "Price: low to high"],
        ["price_desc", "Price: high to low"],
    ])("defines sorting option %s", (value, label) => {
        expect(SORTS).toContainEqual({
            value,
            label,
        })
    })
})

// --------------------------------------------------
// Common categories - 3 tests
// --------------------------------------------------

describe("Marketplace common categories", () => {
    it("defines all eleven category suggestions", () => {
        expect(COMMON_CATEGORIES).toEqual([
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
        ])
    })

    it("does not contain duplicate categories", () => {
        expect(
            new Set(COMMON_CATEGORIES).size
        ).toBe(COMMON_CATEGORIES.length)
    })

    it("contains only nonempty category strings", () => {
        expect(
            COMMON_CATEGORIES.every(
                (category) =>
                    typeof category === "string" &&
                    category.trim().length > 0
            )
        ).toBe(true)
    })
})

// --------------------------------------------------
// Default filters - 2 tests
// --------------------------------------------------

describe("EMPTY_MARKET_FILTERS", () => {
    it("defines the expected default filter values", () => {
        expect(EMPTY_MARKET_FILTERS).toEqual({
            search: "",
            category: "",
            condition: "",
            price: "any",
            sort: "newest",
        })
    })

    it("uses valid default price and sorting options", () => {
        expect(
            PRICE_RANGES.some(
                (item) =>
                    item.value === EMPTY_MARKET_FILTERS.price
            )
        ).toBe(true)

        expect(
            SORTS.some(
                (item) =>
                    item.value === EMPTY_MARKET_FILTERS.sort
            )
        ).toBe(true)
    })
})

// --------------------------------------------------
// toListingParams - 14 tests
// --------------------------------------------------

describe("toListingParams", () => {
    it("returns only the default sort when no filters are applied", () => {
        expect(
            toListingParams(filters())
        ).toEqual({
            sort: "newest",
        })
    })

    it("includes a nonempty search term", () => {
        expect(
            toListingParams(
                filters({ search: "helmet" })
            )
        ).toEqual({
            sort: "newest",
            search: "helmet",
        })
    })

    it("trims leading and trailing search whitespace", () => {
        expect(
            toListingParams(
                filters({
                    search: "  motorcycle helmet  ",
                })
            )
        ).toEqual({
            sort: "newest",
            search: "motorcycle helmet",
        })
    })

    it("omits a whitespace-only search term", () => {
        expect(
            toListingParams(
                filters({ search: "   \t\n " })
            )
        ).toEqual({
            sort: "newest",
        })
    })

    it("includes the selected category", () => {
        expect(
            toListingParams(
                filters({ category: "Helmets" })
            )
        ).toEqual({
            sort: "newest",
            category: "Helmets",
        })
    })

    it("includes the backend condition value", () => {
        expect(
            toListingParams(
                filters({ condition: "like_new" })
            )
        ).toEqual({
            sort: "newest",
            condition: "like_new",
        })
    })

    it("supports sorting from lowest to highest price", () => {
        expect(
            toListingParams(
                filters({ sort: "price_asc" })
            )
        ).toEqual({
            sort: "price_asc",
        })
    })

    it("supports sorting from highest to lowest price", () => {
        expect(
            toListingParams(
                filters({ sort: "price_desc" })
            )
        ).toEqual({
            sort: "price_desc",
        })
    })

    it("converts Under $100 into a maximum price parameter", () => {
        expect(
            toListingParams(
                filters({ price: "under-100" })
            )
        ).toEqual({
            sort: "newest",
            max_price: 100,
        })
    })

    it("converts $100 to $300 into minimum and maximum parameters", () => {
        expect(
            toListingParams(
                filters({ price: "100-300" })
            )
        ).toEqual({
            sort: "newest",
            min_price: 100,
            max_price: 300,
        })
    })

    it("converts $300 to $600 into minimum and maximum parameters", () => {
        expect(
            toListingParams(
                filters({ price: "300-600" })
            )
        ).toEqual({
            sort: "newest",
            min_price: 300,
            max_price: 600,
        })
    })

    it("converts Over $600 into a minimum price parameter", () => {
        expect(
            toListingParams(
                filters({ price: "over-600" })
            )
        ).toEqual({
            sort: "newest",
            min_price: 600,
        })
    })

    it("omits price limits for an unknown price range", () => {
        expect(
            toListingParams(
                filters({ price: "unknown-range" })
            )
        ).toEqual({
            sort: "newest",
        })
    })

    it("combines all active filters without modifying the original object", () => {
        const original = Object.freeze(
            filters({
                search: "  full face helmet  ",
                category: "Helmets",
                condition: "like_new",
                price: "100-300",
                sort: "price_asc",
            })
        )

        expect(
            toListingParams(original)
        ).toEqual({
            sort: "price_asc",
            search: "full face helmet",
            category: "Helmets",
            condition: "like_new",
            min_price: 100,
            max_price: 300,
        })

        expect(original.search).toBe(
            "  full face helmet  "
        )

        expect(original.price).toBe("100-300")
    })
})

// --------------------------------------------------
// isUnfiltered - 8 tests
// --------------------------------------------------

describe("isUnfiltered", () => {
    it("returns true for the default filters", () => {
        expect(
            isUnfiltered(filters())
        ).toBe(true)
    })

    it("treats a whitespace-only search as unfiltered", () => {
        expect(
            isUnfiltered(
                filters({ search: "  \t\n " })
            )
        ).toBe(true)
    })

    it("returns false when a search term is applied", () => {
        expect(
            isUnfiltered(
                filters({ search: "exhaust" })
            )
        ).toBe(false)
    })

    it("returns false when a category is selected", () => {
        expect(
            isUnfiltered(
                filters({ category: "Parts" })
            )
        ).toBe(false)
    })

    it("returns false when a condition is selected", () => {
        expect(
            isUnfiltered(
                filters({ condition: "good" })
            )
        ).toBe(false)
    })

    it("returns false for every restricted price range", () => {
        const restrictedRanges = [
            "under-100",
            "100-300",
            "300-600",
            "over-600",
        ]

        for (const price of restrictedRanges) {
            expect(
                isUnfiltered(filters({ price }))
            ).toBe(false)
        }
    })

    it("does not treat sorting alone as a restrictive filter", () => {
        for (const sort of [
            "newest",
            "price_asc",
            "price_desc",
        ]) {
            expect(
                isUnfiltered(filters({ sort }))
            ).toBe(true)
        }
    })

    it("returns false when multiple restrictive filters are applied", () => {
        expect(
            isUnfiltered(
                filters({
                    search: "helmet",
                    category: "Helmets",
                    condition: "new",
                    price: "100-300",
                    sort: "price_asc",
                })
            )
        ).toBe(false)
    })
})
