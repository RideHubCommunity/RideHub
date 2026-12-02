import { describe, it, expect, vi, beforeEach } from "vitest"

import {
  api,
  tokenStorage,
  SESSION_EXPIRED_EVENT,
  getErrorMessage,
} from "@/api/client"

beforeEach(() => {
  localStorage.clear()
})

describe("API client - Token storage", () => {
  it("returns null when no token exists", () => {
    expect(tokenStorage.get()).toBeNull()
  })

  it("saves an authentication token", () => {
    tokenStorage.set("test-token")

    expect(tokenStorage.get()).toBe("test-token")
  })

  it("replaces an existing token", () => {
    tokenStorage.set("old-token")
    tokenStorage.set("new-token")

    expect(tokenStorage.get()).toBe("new-token")
  })

  it("removes the authentication token", () => {
    tokenStorage.set("test-token")
    tokenStorage.clear()

    expect(tokenStorage.get()).toBeNull()
  })

  it("does not remove unrelated localStorage data", () => {
    localStorage.setItem("theme", "dark")

    tokenStorage.set("test-token")
    tokenStorage.clear()

    expect(localStorage.getItem("theme")).toBe("dark")
  })
})

describe("API client - Request handling", () => {
  it("attaches a Bearer token to authenticated requests", async () => {
    tokenStorage.set("test-token")

    const adapter = vi.fn(async (config) => ({
      data: {},
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    }))

    await api.get("/users/me", { adapter })

    const config = adapter.mock.calls[0][0]

    expect(config.headers.Authorization)
      .toBe("Bearer test-token")
  })

  it("does not attach a token when logged out", async () => {
    const adapter = vi.fn(async (config) => ({
      data: {},
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    }))

    await api.get("/users/me", { adapter })

    const config = adapter.mock.calls[0][0]

    expect(config.headers.Authorization)
      .toBeUndefined()
  })
})

describe("API client - Session expiration", () => {
  it("clears the token when an authenticated request returns 401", async () => {
    tokenStorage.set("expired-token")

    const adapter = async (config) => {
      throw {
        response: { status: 401 },
        config,
      }
    }

    await expect(
      api.get("/users/me", { adapter })
    ).rejects.toBeDefined()

    expect(tokenStorage.get()).toBeNull()
  })

  it("dispatches a session expiration event", async () => {
    tokenStorage.set("expired-token")

    const listener = vi.fn()

    window.addEventListener(
      SESSION_EXPIRED_EVENT,
      listener
    )

    const adapter = async (config) => {
      throw {
        response: { status: 401 },
        config,
      }
    }

    try {
      await expect(
        api.get("/users/me", { adapter })
      ).rejects.toBeDefined()

      expect(listener).toHaveBeenCalledTimes(1)
    } finally {
      window.removeEventListener(
        SESSION_EXPIRED_EVENT,
        listener
      )
    }
  })

  it("does not dispatch session expiration for an unauthenticated 401", async () => {
    const listener = vi.fn()

    window.addEventListener(
      SESSION_EXPIRED_EVENT,
      listener
    )

    const adapter = async (config) => {
      throw {
        response: { status: 401 },
        config,
      }
    }

    try {
      await expect(
        api.post(
          "/auth/login",
          {
            email: "test@example.test",
            password: "incorrect",
          },
          { adapter }
        )
      ).rejects.toBeDefined()

      expect(listener).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener(
        SESSION_EXPIRED_EVENT,
        listener
      )
    }
  })

  it("retains the token when the server returns 500", async () => {
    tokenStorage.set("valid-token")

    const adapter = async (config) => {
      throw {
        response: { status: 500 },
        config,
      }
    }

    await expect(
      api.get("/users/me", { adapter })
    ).rejects.toBeDefined()

    expect(tokenStorage.get()).toBe("valid-token")
  })
})

describe("API client - Error messages", () => {
  it("returns a connection error when no response exists", () => {
    expect(getErrorMessage(new Error("Network error")))
      .toBe(
        "Can't reach the RideHub server. Check that the backend is running."
      )
  })

  it("returns the backend error message", () => {
    const error = {
      response: {
        data: {
          detail: "Invalid credentials",
        },
      },
    }

    expect(getErrorMessage(error))
      .toBe("Invalid credentials")
  })

  it("removes the body prefix from validation errors", () => {
    const error = {
      response: {
        data: {
          detail: "body.password: Field required",
        },
      },
    }

    expect(getErrorMessage(error))
      .toBe("password: Field required")
  })

  it("returns the default fallback for missing details", () => {
    const error = {
      response: {
        data: {},
      },
    }

    expect(getErrorMessage(error))
      .toBe("Something went wrong. Please try again.")
  })

  it("supports a custom fallback message", () => {
    const error = {
      response: {
        data: {},
      },
    }

    expect(getErrorMessage(error, "Unable to save ride."))
      .toBe("Unable to save ride.")
  })

  it("handles non-string validation details", () => {
    const error = {
      response: {
        data: {
          detail: [{ msg: "Invalid input" }],
        },
      },
    }

    expect(getErrorMessage(error))
      .toBe("Something went wrong. Please try again.")
  })
})