import axios from "axios"

// The backend address comes from frontend/.env, so each machine can point at
// its own server. The fallback matches the backend's default local address.
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api"

const TOKEN_KEY = "ridehub_token"

// token in localStorage. Only the token is saved.
// the user's details are fetched again from the backend after a refresh
export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

// Sent when the backend rejects our token, so the login state can log out
export const SESSION_EXPIRED_EVENT = "ridehub:session-expired"

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
})

// Before every request: attach the token if we have one
api.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// After every failed request: if the token was rejected, end the session
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // A 401 on a request that carried a token means the session is over:
    // it expired (60 minutes), was logged out, or was signed on another machine


    // A wrong password also returns 401 (but that request = no token)
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      tokenStorage.clear()
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }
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