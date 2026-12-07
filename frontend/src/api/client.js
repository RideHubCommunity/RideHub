import axios from "axios"

// The backend address comes from frontend/.env, so each machine can point at
// its own server. The fallback matches the backend's default local address.
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api"

const TOKEN_KEY = "ridehub_token"

// The access token is saved in localStorage and lasts 15 minutes.
// The refresh token is in an httpOnly cookie, which JavaScript can't read at all.
// The user's details are fetched again from the backend after a page refresh.
export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

// Sent when the session is really over, so the login state can log out
export const SESSION_EXPIRED_EVENT = "ridehub:session-expired"

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  // Lets the browser send the refresh cookie in local development, where the website (port 3000)
  // and the backend (port 8000) are different addresses. In Docker both are on port 8443.
  withCredentials: true,
})

// Before every request: attach the token if we have one
api.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// These never trigger a refresh: a wrong password is a normal 401,
// and a refused refresh means the session is really over.
const NO_REFRESH = ["/auth/login", "/auth/register", "/auth/refresh"]

// The refresh that is running right now, if any
let refreshing = null

// Gets a new access token with the refresh cookie. Requests that fail at the same
// moment share one refresh, because each refresh token works only once.
function getNewToken(sentHeader) {
  // Another tab may have refreshed already. Then its new token is in localStorage.
  const saved = tokenStorage.get()
  if (saved && `Bearer ${saved}` !== sentHeader) {
    return Promise.resolve(saved)
  }

  if (!refreshing) {
    refreshing = api
      .post("/auth/refresh")
      .then((response) => {
        tokenStorage.set(response.data.access_token)
        return response.data.access_token
      })
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

function endSession() {
  tokenStorage.clear()
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}

// After every failed request: if the access token was refused, get a new one and try once more
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config
    const sentHeader = config?.headers?.Authorization

    // Only a 401 on a request that carried a token means the token is the problem
    if (error.response?.status !== 401 || !sentHeader || NO_REFRESH.includes(config.url)) {
      return Promise.reject(error)
    }

    // The access token expired (15 minutes) or was logged out: use the refresh cookie once
    if (!config.retried) {
      config.retried = true
      let token
      try {
        token = await getNewToken(sentHeader)
      } catch {
        // The refresh cookie is missing, expired or already used, so the session is over
        endSession()
        return Promise.reject(error)
      }
      config.headers.Authorization = `Bearer ${token}`
      return api(config)
    }

    // Even the new token was refused, so the session is over
    endSession()
    return Promise.reject(error)
  }
)

// Turn any request error into one sentence
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (!error?.response) {
    return "Can't reach the RideHub server. Check that the backend is running."
  }

  const detail = error.response.data?.detail
  if (typeof detail !== "string") {
    return fallback
  }

  // Validation errors name the field like "body.password: ...". Drop the first part
  return detail.replace(/\bbody\./g, "")
}