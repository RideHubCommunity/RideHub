import { useState } from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Routes, Route } from "react-router-dom"

import LoginPage from "@/views/auth/LoginPage"
import { AuthContext } from "@/auth/authContext"

describe("LoginPage", () => {
  let login

  beforeEach(() => {
    login = vi.fn()
  })

  function renderLogin({
    user = null,
    state = undefined,
  } = {}) {
    function TestAuthProvider({ children }) {
      const [currentUser, setCurrentUser] = useState(user)

      async function handleLogin(email, password) {
        const result = await login(email, password)

        if (result) {
          setCurrentUser(result)
        }

        return result
      }

      return (
        <AuthContext.Provider
          value={{
            user: currentUser,
            status: "ready",
            login: handleLogin,
          }}
        >
          {children}
        </AuthContext.Provider>
      )
    }

    return render(
      <MemoryRouter
        initialEntries={[
          { pathname: "/login", state },
        ]}
      >
        <TestAuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/rider" element={<h1>Rider dashboard</h1>} />
            <Route path="/workshop" element={<h1>Workshop dashboard</h1>} />
            <Route path="/register" element={<h1>Registration page</h1>} />
            <Route path="/messages" element={<h1>Messages page</h1>} />
          </Routes>
        </TestAuthProvider>
      </MemoryRouter>
    )
  }

  async function enterCredentials() {
    const interaction = userEvent.setup()

    await interaction.type(
      screen.getByLabelText(/email address/i),
      "giorgi@ridehub.test"
    )

    await interaction.type(
      screen.getByLabelText(/^password$/i),
      "Password123!"
    )

    return interaction
  }

  it("renders the login page and form", () => {
    renderLogin()

    expect(
      screen.getByRole("heading", {
        name: /get back on the road/i,
      })
    ).toBeInTheDocument()

    expect(
      screen.getByLabelText(/email address/i)
    ).toBeInTheDocument()

    expect(
      screen.getByLabelText(/^password$/i)
    ).toBeInTheDocument()

    expect(
      screen.getByRole("button", { name: /log in/i })
    ).toBeInTheDocument()
  })

  it("accepts email input", async () => {
    renderLogin()

    const interaction = userEvent.setup()
    const email = screen.getByLabelText(/email address/i)

    await interaction.type(email, "ana@ridehub.test")

    expect(email).toHaveValue("ana@ridehub.test")
    expect(email).toHaveAttribute("type", "email")
  })

  it("accepts and masks password input", async () => {
    renderLogin()

    const interaction = userEvent.setup()
    const password = screen.getByLabelText(/^password$/i)

    await interaction.type(password, "Password123!")

    expect(password).toHaveValue("Password123!")
    expect(password).toHaveAttribute("type", "password")
  })

  it("requires both email and password", async () => {
    renderLogin()

    const interaction = userEvent.setup()

    expect(
      screen.getByLabelText(/email address/i)
    ).toBeRequired()

    expect(
      screen.getByLabelText(/^password$/i)
    ).toBeRequired()

    await interaction.click(
      screen.getByRole("button", { name: /log in/i })
    )

    expect(login).not.toHaveBeenCalled()
  })

  it("submits the entered credentials", async () => {
    login.mockResolvedValue({
      id: 1,
      role: "rider",
    })

    renderLogin()

    const interaction = await enterCredentials()

    await interaction.click(
      screen.getByRole("button", { name: /log in/i })
    )

    expect(login).toHaveBeenCalledWith(
      "giorgi@ridehub.test",
      "Password123!"
    )

    expect(login).toHaveBeenCalledTimes(1)
  })

  it("disables the login button while submitting", async () => {
    login.mockImplementation(
      () => new Promise(() => {})
    )

    renderLogin()

    const interaction = await enterCredentials()

    await interaction.click(
      screen.getByRole("button", { name: /log in/i })
    )

    expect(
      screen.getByRole("button", { name: /logging in/i })
    ).toBeDisabled()
  })

  it("displays an error for invalid credentials", async () => {
    login.mockRejectedValue({
      response: {
        status: 401,
        data: {
          detail: "Invalid email or password",
        },
      },
    })

    renderLogin()

    const interaction = await enterCredentials()

    await interaction.click(
      screen.getByRole("button", { name: /log in/i })
    )

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Invalid email or password")

    expect(
      screen.getByRole("button", { name: /log in/i })
    ).toBeEnabled()
  })

  it("shows the waiting message after too many failed attempts", async () => {
    login.mockRejectedValue({
      response: {
        status: 429,
        data: {
          detail: "Too many failed login attempts. Try again in 15 minutes.",
        },
      },
    })

    renderLogin()

    const interaction = await enterCredentials()

    await interaction.click(
      screen.getByRole("button", { name: /log in/i })
    )

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Too many failed login attempts. Try again in 15 minutes.")
  })

  it("displays an error when the server is unavailable", async () => {
    login.mockRejectedValue(new Error("Network error"))

    renderLogin()

    const interaction = await enterCredentials()

    await interaction.click(
      screen.getByRole("button", { name: /log in/i })
    )

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Can't reach the RideHub server")
  })

  it("redirects a rider after successful login", async () => {
    login.mockResolvedValue({
      id: 1,
      role: "rider",
    })

    renderLogin()

    const interaction = await enterCredentials()

    await interaction.click(
      screen.getByRole("button", { name: /log in/i })
    )

    expect(
      await screen.findByRole("heading", {
        name: "Rider dashboard",
      })
    ).toBeInTheDocument()
  })

  it("redirects a shop after successful login", async () => {
    login.mockResolvedValue({
      id: 2,
      role: "shop",
    })

    renderLogin()

    const interaction = await enterCredentials()

    await interaction.click(
      screen.getByRole("button", { name: /log in/i })
    )

    expect(
      await screen.findByRole("heading", {
        name: "Workshop dashboard",
      })
    ).toBeInTheDocument()
  })

  it("redirects to the originally requested page", async () => {
    login.mockResolvedValue({
      id: 1,
      role: "rider",
    })

    renderLogin({
      state: { from: "/messages" },
    })

    const interaction = await enterCredentials()

    await interaction.click(
      screen.getByRole("button", { name: /log in/i })
    )

    expect(
      await screen.findByRole("heading", {
        name: "Messages page",
      })
    ).toBeInTheDocument()
  })

  it("navigates to the registration page", async () => {
    renderLogin()

    const interaction = userEvent.setup()

    await interaction.click(
      screen.getByRole("link", {
        name: /create an account/i,
      })
    )

    expect(
      await screen.findByRole("heading", {
        name: "Registration page",
      })
    ).toBeInTheDocument()
  })
})
