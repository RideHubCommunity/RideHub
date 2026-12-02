import { describe, it, expect } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"

import MotorcyclePhoto from "@/components/garage/MotorcyclePhoto"

const motorcycle = {
  id: 101,
  year: 2024,
  make: "Harley-Davidson",
  model: "Street Glide",
  mileage: 12500,
  image_url: "https://example.com/motorcycle.jpg",
}

describe("MotorcyclePhoto", () => {
  it("displays a motorcycle photo from an HTTPS URL", () => {
    render(<MotorcyclePhoto motorcycle={motorcycle} />)

    expect(
      screen.getByRole("img")
    ).toHaveAttribute("src", motorcycle.image_url)
  })

  it("accepts an HTTP photo URL", () => {
    render(
      <MotorcyclePhoto
        motorcycle={{
          ...motorcycle,
          image_url: "http://example.com/bike.jpg",
        }}
      />
    )

    expect(
      screen.getByRole("img")
    ).toHaveAttribute(
      "src",
      "http://example.com/bike.jpg"
    )
  })

  it("accepts uppercase HTTPS protocols", () => {
    render(
      <MotorcyclePhoto
        motorcycle={{
          ...motorcycle,
          image_url: "HTTPS://example.com/bike.jpg",
        }}
      />
    )

    expect(
      screen.getByRole("img")
    ).toBeInTheDocument()
  })

  it("includes the year, make and model in the alternative text", () => {
    render(<MotorcyclePhoto motorcycle={motorcycle} />)

    expect(
      screen.getByRole("img")
    ).toHaveAttribute(
      "alt",
      "2024 Harley-Davidson Street Glide"
    )
  })

  it("uses lazy loading for motorcycle photos", () => {
    render(<MotorcyclePhoto motorcycle={motorcycle} />)

    expect(
      screen.getByRole("img")
    ).toHaveAttribute("loading", "lazy")
  })

  it("applies the supplied className to the photo", () => {
    render(
      <MotorcyclePhoto
        motorcycle={motorcycle}
        className="custom-photo"
      />
    )

    expect(
      screen.getByRole("img")
    ).toHaveClass("custom-photo")
  })

  it("uses empty alternative text for decorative photos", () => {
    const { container } = render(
      <MotorcyclePhoto
        motorcycle={motorcycle}
        decorative
      />
    )

    expect(
      container.querySelector("img")
    ).toHaveAttribute("alt", "")
  })

  it("displays the fallback icon when the photo URL is null", () => {
    const { container } = render(
      <MotorcyclePhoto
        motorcycle={{
          ...motorcycle,
          image_url: null,
        }}
      />
    )

    expect(
      container.querySelector("img")
    ).not.toBeInTheDocument()

    expect(
      container.querySelector("svg")
    ).toBeInTheDocument()
  })

  it("displays the fallback icon when the photo URL is missing", () => {
    const { container } = render(
      <MotorcyclePhoto
        motorcycle={{
          ...motorcycle,
          image_url: undefined,
        }}
      />
    )

    expect(
      container.querySelector("img")
    ).not.toBeInTheDocument()

    expect(
      container.querySelector("svg")
    ).toBeInTheDocument()
  })

  it("displays the fallback icon when the photo URL is empty", () => {
    const { container } = render(
      <MotorcyclePhoto
        motorcycle={{
          ...motorcycle,
          image_url: "",
        }}
      />
    )

    expect(
      container.querySelector("img")
    ).not.toBeInTheDocument()

    expect(
      container.querySelector("svg")
    ).toBeInTheDocument()
  })

  it("rejects unsupported photo URL protocols", () => {
    const { container, rerender } = render(
      <MotorcyclePhoto
        motorcycle={{
          ...motorcycle,
          image_url: "ftp://example.com/bike.jpg",
        }}
      />
    )

    const invalidUrls = [
      "ftp://example.com/bike.jpg",
      "file:///bike.jpg",
      "javascript:alert(1)",
      "data:image/png;base64,example",
      "/images/bike.jpg",
      "not-a-url",
    ]

    for (const imageUrl of invalidUrls) {
      rerender(
        <MotorcyclePhoto
          motorcycle={{
            ...motorcycle,
            image_url: imageUrl,
          }}
        />
      )

      expect(
        container.querySelector("img")
      ).not.toBeInTheDocument()

      expect(
        container.querySelector("svg")
      ).toBeInTheDocument()
    }
  })

  it("hides the fallback icon from screen readers", () => {
    const { container } = render(
      <MotorcyclePhoto
        motorcycle={{
          ...motorcycle,
          image_url: null,
        }}
      />
    )

    expect(
      container.firstElementChild
    ).toHaveAttribute("aria-hidden", "true")
  })

  it("applies the supplied className to the fallback", () => {
    const { container } = render(
      <MotorcyclePhoto
        motorcycle={{
          ...motorcycle,
          image_url: null,
        }}
        className="custom-fallback"
      />
    )

    expect(
      container.firstElementChild
    ).toHaveClass("custom-fallback")
  })

  it("replaces a failed photo with the fallback icon", () => {
    const { container, rerender } = render(
      <MotorcyclePhoto motorcycle={motorcycle} />
    )

    fireEvent.error(screen.getByRole("img"))

    expect(
      container.querySelector("img")
    ).not.toBeInTheDocument()

    expect(
      container.querySelector("svg")
    ).toBeInTheDocument()

    rerender(
      <MotorcyclePhoto motorcycle={motorcycle} />
    )

    expect(
      container.querySelector("img")
    ).not.toBeInTheDocument()
  })

  it("attempts to display a new photo after the previous URL failed", () => {
    const { rerender } = render(
      <MotorcyclePhoto motorcycle={motorcycle} />
    )

    fireEvent.error(screen.getByRole("img"))

    expect(
      screen.queryByRole("img")
    ).not.toBeInTheDocument()

    const newUrl = "https://example.com/new-bike.jpg"

    rerender(
      <MotorcyclePhoto
        motorcycle={{
          ...motorcycle,
          image_url: newUrl,
        }}
      />
    )

    expect(
      screen.getByRole("img")
    ).toHaveAttribute("src", newUrl)
  })
})
