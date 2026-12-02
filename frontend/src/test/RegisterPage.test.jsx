import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
  MemoryRouter,
  Routes,
  Route,
  useLocation,
} from "react-router-dom"

import RegisterPage from "@/pages/auth/RegisterPage"
import { AuthContext } from "@/auth/authContext"

const register = vi.fn()
const login = vi.fn()

function LoginDestination() {
  const location = useLocation()

  return (
    <div>
      <h1>Login destination</h1>
      <p>{location.state?.notice}</p>
    </div>
  )
}

function renderRegister(user = null) {
  return render(
    <AuthContext.Provider
      value={{
        user,
        status: "ready",
        register,
        login,
        logout: vi.fn(),
      }}
    >
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginDestination />} />
          <Route path="/rider" element={<h1>Rider dashboard</h1>} />
          <Route path="/workshop" element={<h1>Workshop dashboard</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}

async function fillRiderForm(user) {
  await user.type(
    screen.getByLabelText(/email address/i),
    "rider@example.com"
  )

  await user.type(
    screen.getByLabelText(/^password/i),
    "Password123!"
  )

  await user.type(
    screen.getByLabelText(/display name/i),
    "Test Rider"
  )
}

async function fillShopForm(user) {
  await user.click(
    screen.getByRole("radio", { name: /I'm a mechanic/i })
  )

  await user.type(
    screen.getByLabelText(/email address/i),
    "shop@example.com"
  )

  await user.type(
    screen.getByLabelText(/^password/i),
    "Password123!"
  )

  await user.type(
    screen.getByLabelText(/shop name/i),
    "Test Motorcycle Shop"
  )

  await user.type(
    screen.getByLabelText(/location/i),
    "San Diego"
  )
}

describe("RegisterPage", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    register.mockResolvedValue({})
    login.mockResolvedValue({})
  })

  it("renders the registration page", () => {
    renderRegister()

    expect(
      screen.getByRole("heading", {
        name: /how do you ridehub/i,
      })
    ).toBeInTheDocument()
  })

  it("displays both account type options", () => {
    renderRegister()

    expect(
      screen.getByRole("radio", { name: /I'm a rider/i })
    ).toBeInTheDocument()

    expect(
      screen.getByRole("radio", { name: /I'm a mechanic/i })
    ).toBeInTheDocument()
  })

  it("selects the rider account by default", () => {
    renderRegister()

    expect(
      screen.getByRole("radio", { name: /I'm a rider/i })
    ).toBeChecked()
  })

  it("displays the rider display name field", () => {
    renderRegister()

    expect(
      screen.getByLabelText(/display name/i)
    ).toBeInTheDocument()

    expect(
      screen.queryByLabelText(/shop name/i)
    ).not.toBeInTheDocument()
  })

  it("displays mechanic-specific fields when selected", async () => {
    const user = userEvent.setup()
    renderRegister()

    await user.click(
      screen.getByRole("radio", { name: /I'm a mechanic/i })
    )

    expect(
      screen.getByLabelText(/shop name/i)
    ).toBeInTheDocument()

    expect(
      screen.getByLabelText(/location/i)
    ).toBeInTheDocument()

    expect(
      screen.queryByLabelText(/display name/i)
    ).not.toBeInTheDocument()
  })

  it("changes the submit button for mechanic accounts", async () => {
    const user = userEvent.setup()
    renderRegister()

    await user.click(
      screen.getByRole("radio", { name: /I'm a mechanic/i })
    )

    expect(
      screen.getByRole("button", {
        name: /create mechanic account/i,
      })
    ).toBeInTheDocument()
  })

  it("restores rider fields when switching back", async () => {
    const user = userEvent.setup()
    renderRegister()

    await user.click(
      screen.getByRole("radio", { name: /I'm a mechanic/i })
    )

    await user.click(
      screen.getByRole("radio", { name: /I'm a rider/i })
    )

    expect(
      screen.getByLabelText(/display name/i)
    ).toBeInTheDocument()

    expect(
      screen.queryByLabelText(/shop name/i)
    ).not.toBeInTheDocument()
  })

  it("requires an email address", () => {
    renderRegister()

    expect(
      screen.getByLabelText(/email address/i)
    ).toBeRequired()
  })

  it("requires a password", () => {
    renderRegister()

    expect(
      screen.getByLabelText(/^password/i)
    ).toBeRequired()
  })

  it("sets a minimum password length of eight characters", () => {
    renderRegister()

    expect(
      screen.getByLabelText(/^password/i)
    ).toHaveAttribute("minlength", "8")
  })

  it("requires a rider display name", () => {
    renderRegister()

    expect(
      screen.getByLabelText(/display name/i)
    ).toBeRequired()
  })

  it("requires a mechanic shop name and location", async () => {
    const user = userEvent.setup()
    renderRegister()

    await user.click(
      screen.getByRole("radio", { name: /I'm a mechanic/i })
    )

    expect(
      screen.getByLabelText(/shop name/i)
    ).toBeRequired()

    expect(
      screen.getByLabelText(/location/i)
    ).toBeRequired()
  })

  it("submits the correct rider registration payload", async () => {
    const user = userEvent.setup()
    renderRegister()

    await fillRiderForm(user)

    await user.click(
      screen.getByRole("button", {
        name: /create rider account/i,
      })
    )

    expect(register).toHaveBeenCalledWith({
      role: "rider",
      email: "rider@example.com",
      password: "Password123!",
      display_name: "Test Rider",
    })
  })

  it("submits the correct mechanic registration payload", async () => {
    const user = userEvent.setup()
    renderRegister()

    await fillShopForm(user)

    await user.click(
      screen.getByRole("button", {
        name: /create mechanic account/i,
      })
    )

    expect(register).toHaveBeenCalledWith({
      role: "shop",
      email: "shop@example.com",
      password: "Password123!",
      business_name: "Test Motorcycle Shop",
      location: "San Diego",
    })
  })

  it("attempts automatic login after registration", async () => {
    const user = userEvent.setup()
    renderRegister()

    await fillRiderForm(user)

    await user.click(
      screen.getByRole("button", {
        name: /create rider account/i,
      })
    )

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith(
        "rider@example.com",
        "Password123!"
      )
    })
  })

  it("displays registration errors and does not attempt login", async () => {
    register.mockRejectedValue({
      response: {
        status: 409,
        data: {
          detail: "Email already registered",
        },
      },
    })

    const user = userEvent.setup()
    renderRegister()

    await fillRiderForm(user)

    await user.click(
      screen.getByRole("button", {
        name: /create rider account/i,
      })
    )

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Email already registered")

    expect(login).not.toHaveBeenCalled()

    expect(
      screen.getByRole("button", {
        name: /create rider account/i,
      })
    ).toBeEnabled()
  })

  it("disables the submit button while registering", async () => {
    register.mockReturnValue(new Promise(() => {}))

    const user = userEvent.setup()
    renderRegister()

    await fillRiderForm(user)

    await user.click(
      screen.getByRole("button", {
        name: /create rider account/i,
      })
    )

    const button = screen.getByRole("button", {
      name: /creating your account/i,
    })

    expect(button).toBeDisabled()

    await user.click(button)

    expect(register).toHaveBeenCalledTimes(1)
  })

  it("redirects to login when automatic login fails", async () => {
    login.mockRejectedValue(new Error("Login failed"))

    const user = userEvent.setup()
    renderRegister()

    await fillRiderForm(user)

    await user.click(
      screen.getByRole("button", {
        name: /create rider account/i,
      })
    )

    expect(
      await screen.findByRole("heading", {
        name: /login destination/i,
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText("Your account is ready. Please log in.")
    ).toBeInTheDocument()
  })

  it("redirects an authenticated rider to the rider dashboard", async () => {
    renderRegister({ role: "rider" })

    expect(
      await screen.findByRole("heading", {
        name: /rider dashboard/i,
      })
    ).toBeInTheDocument()
  })

  it("redirects an authenticated shop to the workshop dashboard", async () => {
    renderRegister({ role: "shop" })

    expect(
      await screen.findByRole("heading", {
        name: /workshop dashboard/i,
      })
    ).toBeInTheDocument()
  })
})
