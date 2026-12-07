import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderHook, act, waitFor } from "@testing-library/react"

import AuthProvider from "@/auth/AuthProvider"
import { useAuth } from "@/auth/authContext"
import {
  api,
  tokenStorage,
  SESSION_EXPIRED_EVENT,
} from "@/api/client"

// Mock API requests while keeping real token storage.
vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    api: {
      get: vi.fn(),
      post: vi.fn(),
    },
  }
})

const rider = {
  id: 1,
  email: "rider@example.test",
  role: "rider",
}

const testToken = "test-access-token"

function renderAuth() {
  return renderHook(() => useAuth(), {
    wrapper: AuthProvider,
  })
}

async function loginUser(result) {
  api.post.mockResolvedValueOnce({
    data: {
      access_token: testToken,
      user: rider,
    },
  })

  await act(async () => {
    await result.current.login(
      rider.email,
      "TestPassword123!"
    )
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
})

describe("AuthProvider", () => {
  // AUTH-01
  it("starts logged out when no token exists", () => {
    const { result } = renderAuth()

    expect(result.current.user).toBeNull()
    expect(result.current.status).toBe("ready")
    expect(api.get).not.toHaveBeenCalled()
  })

  // AUTH-02
  it("logs in successfully and stores user information", async () => {
    const { result } = renderAuth()

    await loginUser(result)

    expect(result.current.user).toEqual(rider)

    expect(api.post).toHaveBeenCalledWith(
      "/auth/login",
      {
        email: rider.email,
        password: "TestPassword123!",
      }
    )
  })

  // AUTH-03
  it("stores the authentication token in localStorage", async () => {
    const { result } = renderAuth()

    await loginUser(result)

    expect(tokenStorage.get()).toBe(testToken)
    expect(localStorage.getItem("ridehub_token"))
      .toBe(testToken)
  })

  // AUTH-04
  it("remains logged out when login fails", async () => {
    api.post.mockRejectedValueOnce(
      new Error("Invalid credentials")
    )

    const { result } = renderAuth()

    await act(async () => {
      await expect(
        result.current.login(
          rider.email,
          "wrong-password"
        )
      ).rejects.toThrow("Invalid credentials")
    })

    expect(result.current.user).toBeNull()
    expect(tokenStorage.get()).toBeNull()
  })

  // AUTH-05
  it("restores a session using a saved token", async () => {
    tokenStorage.set(testToken)

    api.get.mockResolvedValueOnce({
      data: rider,
    })

    const { result } = renderAuth()

    await waitFor(() => {
      expect(result.current.status).toBe("ready")
    })

    expect(result.current.user).toEqual(rider)
    expect(api.get).toHaveBeenCalledWith("/users/me")
  })

  // AUTH-06
  it("shows checking status while restoring a session", async () => {
    tokenStorage.set(testToken)

    let resolveRequest

    api.get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve
      })
    )

    const { result } = renderAuth()

    expect(result.current.status).toBe("checking")

    await act(async () => {
      resolveRequest({ data: rider })
    })

    expect(result.current.status).toBe("ready")
    expect(result.current.user).toEqual(rider)
  })

  // AUTH-07
  it("retains the token when the server is unavailable", async () => {
    tokenStorage.set(testToken)

    api.get.mockRejectedValueOnce(
      new Error("Network error")
    )

    const { result } = renderAuth()

    await waitFor(() => {
      expect(result.current.status).toBe("ready")
    })

    expect(result.current.user).toBeNull()
    expect(tokenStorage.get()).toBe(testToken)
  })

  // AUTH-08
  it("registers a new account and returns account data", async () => {
    const details = {
      email: rider.email,
      password: "TestPassword123!",
      display_name: "Test Rider",
      role: "rider",
    }

    api.post.mockResolvedValueOnce({
      data: rider,
    })

    const { result } = renderAuth()

    await act(async () => {
      const response = await result.current.register(details)

      expect(response).toEqual(rider)
    })

    expect(api.post).toHaveBeenCalledWith(
      "/auth/register",
      details
    )
  })

  // AUTH-09
  it("does not automatically log in after registration", async () => {
    api.post.mockResolvedValueOnce({
      data: rider,
    })

    const { result } = renderAuth()

    await act(async () => {
      await result.current.register({
        email: rider.email,
        password: "TestPassword123!",
        display_name: "Test Rider",
        role: "rider",
      })
    })

    expect(result.current.user).toBeNull()
    expect(tokenStorage.get()).toBeNull()
  })

  // AUTH-10
  it("clears the user and token after logout", async () => {
    const { result } = renderAuth()

    await loginUser(result)

    api.post.mockResolvedValueOnce({
      data: {},
    })

    await act(async () => {
      await result.current.logout()
    })

    expect(api.post).toHaveBeenCalledWith("/auth/logout")
    expect(result.current.user).toBeNull()
    expect(tokenStorage.get()).toBeNull()
  })

  // AUTH-11
  it("logs out locally even when the server request fails", async () => {
    const { result } = renderAuth()

    await loginUser(result)

    api.post.mockRejectedValueOnce(
      new Error("Server unavailable")
    )

    await act(async () => {
      await result.current.logout()
    })

    expect(result.current.user).toBeNull()
    expect(tokenStorage.get()).toBeNull()
  })

  // AUTH-12
  it("clears the user when a session expires", async () => {
    const { result } = renderAuth()

    await loginUser(result)

    await act(async () => {
      // Simulate the API client's expiration behavior.
      tokenStorage.clear()

      window.dispatchEvent(
        new Event(SESSION_EXPIRED_EVENT)
      )
    })

    expect(result.current.user).toBeNull()
    expect(tokenStorage.get()).toBeNull()
  })

  
  // AUTH-13
  it("remembers a deliberate logout until the next login", async () => {
    const { result } = renderAuth()

    await loginUser(result)
    expect(result.current.loggedOut).toBe(false)

    api.post.mockResolvedValueOnce({ data: {} })
    await act(async () => {
      await result.current.logout()
    })
    expect(result.current.loggedOut).toBe(true)

    await loginUser(result)
    expect(result.current.loggedOut).toBe(false)
  })

  // AUTH-14
  it("does not treat an expired session as a logout", async () => {
    const { result } = renderAuth()

    await loginUser(result)

    await act(async () => {
      tokenStorage.clear()
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    })

    expect(result.current.loggedOut).toBe(false)
  })
})