import { describe, it, expect, vi, beforeEach } from "vitest"
import { api } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"

vi.mock("@/api/client", () => ({
  api: {
    get: vi.fn(),
  },
}))

describe("fetchAllPages", () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  function response(data, total) {
    return {
      data,
      headers:
        total === undefined
          ? {}
          : { "x-total-count": String(total) },
    }
  }

  it("returns records from a single page", async () => {
    const records = [{ id: 1 }, { id: 2 }]

    api.get.mockResolvedValueOnce(response(records, 2))

    expect(await fetchAllPages("/rides")).toEqual(records)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it("combines records from multiple pages", async () => {
    const firstPage = Array.from(
      { length: 100 },
      (_, i) => ({ id: i + 1 })
    )
    const secondPage = [{ id: 101 }, { id: 102 }]

    api.get
      .mockResolvedValueOnce(response(firstPage, 102))
      .mockResolvedValueOnce(response(secondPage, 102))

    const result = await fetchAllPages("/rides")

    expect(result).toEqual([...firstPage, ...secondPage])
    expect(result).toHaveLength(102)
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it("starts at page one and increments page numbers", async () => {
    api.get
      .mockResolvedValueOnce(response([{ id: 1 }], 2))
      .mockResolvedValueOnce(response([{ id: 2 }], 2))

    await fetchAllPages("/rides")

    expect(api.get).toHaveBeenNthCalledWith(
      1,
      "/rides",
      { params: { page: 1, limit: 100 } }
    )

    expect(api.get).toHaveBeenNthCalledWith(
      2,
      "/rides",
      { params: { page: 2, limit: 100 } }
    )
  })

  it("enforces a limit of 100 items per page", async () => {
    api.get.mockResolvedValueOnce(response([], 0))

    await fetchAllPages("/rides", {
      page: 5,
      limit: 20,
    })

    expect(api.get).toHaveBeenCalledWith("/rides", {
      params: { page: 1, limit: 100 },
    })
  })

  it("preserves custom search and filter parameters", async () => {
    api.get.mockResolvedValueOnce(response([], 0))

    await fetchAllPages("/marketplace", {
      search: "motorcycle",
      seller: "me",
    })

    expect(api.get).toHaveBeenCalledWith("/marketplace", {
      params: {
        search: "motorcycle",
        seller: "me",
        page: 1,
        limit: 100,
      },
    })
  })

  it("returns an empty array when no records exist", async () => {
    api.get.mockResolvedValueOnce(response([], 0))

    expect(await fetchAllPages("/messages")).toEqual([])
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it("handles a missing total count header", async () => {
    const records = [{ id: 1 }, { id: 2 }]

    api.get.mockResolvedValueOnce(response(records))

    expect(await fetchAllPages("/rides")).toEqual(records)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it("stops when a subsequent page is empty", async () => {
    api.get
      .mockResolvedValueOnce(response([{ id: 1 }], 10))
      .mockResolvedValueOnce(response([], 10))

    expect(await fetchAllPages("/rides")).toEqual([
      { id: 1 },
    ])

    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it("preserves the original order of records", async () => {
    api.get
      .mockResolvedValueOnce(response([{ id: 3 }, { id: 1 }], 3))
      .mockResolvedValueOnce(response([{ id: 2 }], 3))

    expect(await fetchAllPages("/rides")).toEqual([
      { id: 3 },
      { id: 1 },
      { id: 2 },
    ])
  })

  it("propagates API request errors", async () => {
    api.get.mockRejectedValueOnce(
      new Error("Network error")
    )

    await expect(
      fetchAllPages("/rides")
    ).rejects.toThrow("Network error")
  })
})
