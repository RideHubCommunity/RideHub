import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

import {
  api,
  tokenStorage,
  SESSION_EXPIRED_EVENT,
  getErrorMessage,
} from "@/api/client"

const realAdapter = api.defaults.adapter

beforeEach(() => {
  localStorage.clear()
  // No test talks to a real backend: unless a test says otherwise, every refresh is refused.
  api.defaults.adapter = async (config) => {
    throw { response: { status: 401 }, config }
  }
})

afterEach(() => {
  api.defaults.adapter = realAdapter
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


describe("API client - Refreshing the access token", () => {
  // A fake backend: a refresh returns "new-token", and other requests only accept "new-token".
  function fakeBackend(refresh = vi.fn(async () => ({ access_token: "new-token" }))) {
    api.defaults.adapter = async (config) => {
      if (config.url === "/auth/refresh") {
        return { data: await refresh(), status: 200, statusText: "OK", headers: {}, config }
      }
      if (config.headers.Authorization !== "Bearer new-token") {
        throw { response: { status: 401 }, config }
      }
      return { data: { ok: true }, status: 200, statusText: "OK", headers: {}, config }
    }
    return refresh
  }

  it("lets the browser send the refresh cookie", () => {
    expect(api.defaults.withCredentials).toBe(true)
  })

  it("gets a new access token and repeats the request once", async () => {
    tokenStorage.set("old-token")
    const refresh = fakeBackend()

    const response = await api.get("/users/me")

    expect(response.data).toEqual({ ok: true })
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(tokenStorage.get()).toBe("new-token")
  })

  it("shares one refresh between requests that fail at the same time", async () => {
    tokenStorage.set("old-token")
    const refresh = fakeBackend()

    await Promise.all([
      api.get("/users/me"),
      api.get("/motorcycles"),
      api.get("/messages"),
    ])

    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it("uses a token that another tab already refreshed", async () => {
    tokenStorage.set("old-token")
    const refresh = fakeBackend()
    const backend = api.defaults.adapter

    // While the request is on its way, another tab saves a new token.
    api.defaults.adapter = async (config) => {
      if (config.headers.Authorization === "Bearer old-token") {
        tokenStorage.set("new-token")
      }
      return backend(config)
    }

    const response = await api.get("/users/me")

    expect(response.data).toEqual({ ok: true })
    expect(refresh).not.toHaveBeenCalled()
  })

  it("ends the session when even the new token is refused", async () => {
    tokenStorage.set("old-token")
    const refresh = fakeBackend(vi.fn(async () => ({ access_token: "another-bad-token" })))
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)

    try {
      await expect(api.get("/users/me")).rejects.toBeDefined()

      expect(refresh).toHaveBeenCalledTimes(1)
      expect(listener).toHaveBeenCalledTimes(1)
      expect(tokenStorage.get()).toBeNull()
    } finally {
      window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
    }
  })
})