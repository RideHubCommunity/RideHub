
import { describe, expect, it } from "vitest"
import {
    EMPTY_SHOP_FILTERS,
    splitList,
    formatServicePrice,
    matchesShopSearch,
} from "@/lib/shops"

import { formatMoney } from "@/lib/format"

// ==================================================
// Test fixtures
// ==================================================

const shop = Object.freeze({
    id: 101,
    business_name: "RideHub Performance",
    supported_brands: "Harley-Davidson, Honda, Yamaha",
    location: "San Diego",
    description: "Motorcycle repair and maintenance",
})

const service = (price, pricing_type = "fixed") => ({
    id: 201,
    name: "Oil Change",
    price,
    pricing_type,
})

// ==================================================
// 1. EMPTY_SHOP_FILTERS — 3 tests
// ==================================================

describe("EMPTY_SHOP_FILTERS", () => {
    it("contains all default shop filters", () => {
        expect(EMPTY_SHOP_FILTERS).toEqual({
            search: "",
            location: "",
            service: "",
            rating: "",
            date: "",
        })
    })

    it("contains exactly five filter fields", () => {
        expect(
            Object.keys(EMPTY_SHOP_FILTERS)
        ).toHaveLength(5)
    })

    it("initializes every filter as an empty string", () => {
        expect(
            Object.values(EMPTY_SHOP_FILTERS).every(
                (value) => value === ""
            )
        ).toBe(true)
    })
})

// ==================================================
// 2. splitList — 10 tests
// ==================================================

describe("splitList", () => {
    it("splits a comma-separated brand list", () => {
        expect(
            splitList("Honda, Yamaha, Kawasaki")
        ).toEqual([
            "Honda",
            "Yamaha",
            "Kawasaki",
        ])
    })

    it("handles a single brand", () => {
        expect(splitList("Honda")).toEqual([
            "Honda",
        ])
    })

    it("trims surrounding whitespace", () => {
        expect(
            splitList("  Honda , Yamaha  ,  BMW ")
        ).toEqual([
            "Honda",
            "Yamaha",
            "BMW",
        ])
    })

    it("removes empty entries", () => {
        expect(
            splitList("Honda,,Yamaha, ,BMW")
        ).toEqual([
            "Honda",
            "Yamaha",
            "BMW",
        ])
    })

    it("handles leading and trailing commas", () => {
        expect(
            splitList(",Honda,Yamaha,")
        ).toEqual([
            "Honda",
            "Yamaha",
        ])
    })

    it("returns an empty array for an empty string", () => {
        expect(splitList("")).toEqual([])
    })

    it("returns an empty array for whitespace only", () => {
        expect(splitList("   ")).toEqual([])
    })

    it("handles null and undefined values", () => {
        expect(splitList(null)).toEqual([])
        expect(splitList(undefined)).toEqual([])
    })

    it("preserves spaces and hyphens within brand names", () => {
        expect(
            splitList(
                "Harley-Davidson, Royal Enfield"
            )
        ).toEqual([
            "Harley-Davidson",
            "Royal Enfield",
        ])
    })

    it("preserves original order, case, and duplicates", () => {
        expect(
            splitList("Yamaha, Honda, Yamaha, bmw")
        ).toEqual([
            "Yamaha",
            "Honda",
            "Yamaha",
            "bmw",
        ])
    })
})

// ==================================================
// 3. formatServicePrice — 10 tests
// ==================================================

describe("formatServicePrice", () => {
    it("formats a fixed service price", () => {
        expect(
            formatServicePrice(service(75))
        ).toBe(formatMoney(75))
    })

    it("formats a starting-at service price", () => {
        expect(
            formatServicePrice(
                service(100, "starting_at")
            )
        ).toBe(`From ${formatMoney(100)}`)
    })

    it("formats an hourly service price", () => {
        expect(
            formatServicePrice(
                service(125, "hourly")
            )
        ).toBe(`${formatMoney(125)}/hr`)
    })

    it("requests a quote for a null price", () => {
        expect(
            formatServicePrice(service(null))
        ).toBe("Ask for a quote")
    })

    it("requests a quote when the price is missing", () => {
        expect(
            formatServicePrice({
                pricing_type: "fixed",
            })
        ).toBe("Ask for a quote")
    })

    it("prioritizes a quote over starting-at pricing", () => {
        expect(
            formatServicePrice(
                service(null, "starting_at")
            )
        ).toBe("Ask for a quote")
    })

    it("prioritizes a quote over hourly pricing", () => {
        expect(
            formatServicePrice(
                service(null, "hourly")
            )
        ).toBe("Ask for a quote")
    })

    it("formats a zero price rather than requesting a quote", () => {
        expect(
            formatServicePrice(service(0))
        ).toBe(formatMoney(0))
    })

    it("preserves decimal service prices", () => {
        expect(
            formatServicePrice(
                service(89.95, "starting_at")
            )
        ).toBe(`From ${formatMoney(89.95)}`)

        expect(
            formatServicePrice(
                service(125.50, "hourly")
            )
        ).toBe(`${formatMoney(125.50)}/hr`)
    })

    it("uses the standard amount for unknown or missing pricing types", () => {
        expect(
            formatServicePrice(
                service(75, "unknown")
            )
        ).toBe(formatMoney(75))

        expect(
            formatServicePrice({ price: 75 })
        ).toBe(formatMoney(75))
    })
})

// ==================================================
// 4. matchesShopSearch — 12 tests
// ==================================================

describe("matchesShopSearch", () => {
    it("matches an empty search query", () => {
        expect(
            matchesShopSearch(shop, "")
        ).toBe(true)
    })

    it("matches a whitespace-only search query", () => {
        expect(
            matchesShopSearch(shop, "   ")
        ).toBe(true)
    })

    it("matches the complete business name", () => {
        expect(
            matchesShopSearch(
                shop,
                "RideHub Performance"
            )
        ).toBe(true)
    })

    it("matches a partial business name", () => {
        expect(
            matchesShopSearch(shop, "Performance")
        ).toBe(true)
    })

    it("matches business names case-insensitively", () => {
        expect(
            matchesShopSearch(shop, "RIDEHUB")
        ).toBe(true)

        expect(
            matchesShopSearch(shop, "ridehub")
        ).toBe(true)
    })

    it("trims surrounding search whitespace", () => {
        expect(
            matchesShopSearch(
                shop,
                "  Performance  "
            )
        ).toBe(true)
    })

    it("matches supported motorcycle brands", () => {
        expect(
            matchesShopSearch(shop, "Honda")
        ).toBe(true)

        expect(
            matchesShopSearch(shop, "Yamaha")
        ).toBe(true)
    })

    it("matches partial brand names case-insensitively", () => {
        expect(
            matchesShopSearch(shop, "HARLEY")
        ).toBe(true)

        expect(
            matchesShopSearch(shop, "davidson")
        ).toBe(true)
    })

    it("rejects a query that matches neither name nor brand", () => {
        expect(
            matchesShopSearch(shop, "Ducati")
        ).toBe(false)
    })

    it("does not search location or description fields", () => {
        expect(
            matchesShopSearch(shop, "San Diego")
        ).toBe(false)

        expect(
            matchesShopSearch(shop, "maintenance")
        ).toBe(false)
    })

    it("handles null supported brands", () => {
        const item = {
            ...shop,
            supported_brands: null,
        }

        expect(
            matchesShopSearch(item, "RideHub")
        ).toBe(true)

        expect(
            matchesShopSearch(item, "Honda")
        ).toBe(false)
    })

    it("handles missing supported brands without modifying the shop", () => {
        const item = Object.freeze({
            id: 102,
            business_name: "Precision Motorcycles",
        })

        expect(
            matchesShopSearch(item, "precision")
        ).toBe(true)

        expect(
            matchesShopSearch(item, "Honda")
        ).toBe(false)

        expect(item).toEqual({
            id: 102,
            business_name: "Precision Motorcycles",
        })
    })
})
