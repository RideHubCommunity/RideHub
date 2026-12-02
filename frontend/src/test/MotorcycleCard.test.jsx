import { describe, it, expect } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
  MemoryRouter,
  Routes,
  Route,
  useParams,
} from "react-router-dom"

import MotorcycleCard from "@/components/garage/MotorcycleCard"

const motorcycle = {
  id: 101,
  year: 2024,
  make: "Harley-Davidson",
  model: "Street Glide",
  mileage: 12500,
  image_url: "https://example.com/motorcycle.jpg",
}

const secondMotorcycle = {
  id: 202,
  year: 2022,
  make: "Triumph",
  model: "Street Triple RS",
  mileage: 8500,
  image_url: null,
}

function MotorcycleDestination() {
  const { id } = useParams()

  return <h1>Motorcycle details: {id}</h1>
}

function renderCard(bike = motorcycle) {
  return render(
    <MemoryRouter initialEntries={["/rider/garage"]}>
      <Routes>
        <Route
          path="/rider/garage"
          element={<MotorcycleCard motorcycle={bike} />}
        />

        <Route
          path="/rider/garage/:id"
          element={<MotorcycleDestination />}
        />
      </Routes>
    </MemoryRouter>
  )
}

describe("MotorcycleCard", () => {
  it("renders the motorcycle inside an article", () => {
    renderCard()

    expect(
      screen.getByRole("article")
    ).toBeInTheDocument()
  })

  it("displays the motorcycle make and model", () => {
    renderCard()

    expect(
      screen.getByRole("heading", {
        name: "Harley-Davidson Street Glide",
      })
    ).toBeInTheDocument()
  })

  it("displays the motorcycle model year", () => {
    renderCard()

    expect(
      screen.getByText("2024", { exact: true })
    ).toBeInTheDocument()
  })

  it("displays the current mileage label", () => {
    renderCard()

    expect(
      screen.getByText("Current mileage")
    ).toBeInTheDocument()
  })

  it("formats motorcycle mileage in kilometers", () => {
    renderCard()

    expect(
      screen.getByText(
        `${motorcycle.mileage.toLocaleString()} km`.replace(/\s+/g, " ")
      )
    ).toBeInTheDocument()
  })

  it("displays zero mileage correctly", () => {
    renderCard({
      ...motorcycle,
      mileage: 0,
    })

    expect(
      screen.getByText("0 km", { exact: true })
    ).toBeInTheDocument()
  })

  it("formats high motorcycle mileage correctly", () => {
    const mileage = 1234567

    renderCard({
      ...motorcycle,
      mileage,
    })

    expect(
      screen.getByText(
        `${mileage.toLocaleString()} km`.replace(/\s+/g, " ")
      )
    ).toBeInTheDocument()
  })

  it("displays the motorcycle photo with accessible alternative text", () => {
    renderCard()

    const photo = screen.getByRole("img", {
      name: "2024 Harley-Davidson Street Glide",
    })

    expect(photo).toHaveAttribute(
      "src",
      motorcycle.image_url
    )
  })

  it("displays the fallback icon when a motorcycle has no photo", () => {
    renderCard({
      ...motorcycle,
      image_url: null,
    })

    const article = screen.getByRole("article")

    expect(
      within(article).queryByRole("img")
    ).not.toBeInTheDocument()

    expect(
      article.querySelector('div[aria-hidden="true"] svg')
    ).toBeInTheDocument()
  })

  it("provides an accessible link to the correct motorcycle", () => {
    renderCard()

    const link = screen.getByRole("link", {
      name: /view motorcycle\s*:\s*2024 Harley-Davidson Street Glide/i,
    })

    expect(link).toHaveAttribute(
      "href",
      "/rider/garage/101"
    )
  })

  it("navigates to the motorcycle details page when clicked", async () => {
    const user = userEvent.setup()

    renderCard()

    await user.click(
      screen.getByRole("link", {
        name: /view motorcycle/i,
      })
    )

    expect(
      await screen.findByRole("heading", {
        name: "Motorcycle details: 101",
      })
    ).toBeInTheDocument()
  })

  it("keeps multiple motorcycle cards and their links independent", () => {
    render(
      <MemoryRouter>
        <MotorcycleCard motorcycle={motorcycle} />
        <MotorcycleCard motorcycle={secondMotorcycle} />
      </MemoryRouter>
    )

    const cards = screen.getAllByRole("article")

    expect(cards).toHaveLength(2)

    expect(
      within(cards[0]).getByRole("heading", {
        name: "Harley-Davidson Street Glide",
      })
    ).toBeInTheDocument()

    expect(
      within(cards[1]).getByRole("heading", {
        name: "Triumph Street Triple RS",
      })
    ).toBeInTheDocument()

    expect(
      within(cards[0]).getByRole("link")
    ).toHaveAttribute(
      "href",
      "/rider/garage/101"
    )

    expect(
      within(cards[1]).getByRole("link")
    ).toHaveAttribute(
      "href",
      "/rider/garage/202"
    )

    expect(
      within(cards[1]).getByText(
        `${secondMotorcycle.mileage.toLocaleString()} km`
      )
    ).toBeInTheDocument()
  })
})
