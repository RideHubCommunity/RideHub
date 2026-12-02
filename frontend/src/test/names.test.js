import { describe, it, expect } from "vitest"
import { initialsOf } from "@/lib/names"

describe("initialsOf", () => {
  it("returns initials from a full name", () => {
    expect(initialsOf("Giorgi Beridze")).toBe("GB")
  })

  it("converts lowercase names to uppercase initials", () => {
    expect(initialsOf("ana smith")).toBe("AS")
  })

  it("handles a single name", () => {
    expect(initialsOf("Giorgi")).toBe("G")
  })

  it("uses only the first two parts of a name", () => {
    expect(initialsOf("John Michael Smith")).toBe("JM")
  })

  it("handles extra whitespace", () => {
    expect(initialsOf("  Giorgi   Beridze  ")).toBe("GB")
  })

  it("generates initials from an email address", () => {
    expect(initialsOf("giorgi@ridehub.test")).toBe("GR")
  })

  it("handles an empty string", () => {
    expect(initialsOf("")).toBe("")
  })
})
