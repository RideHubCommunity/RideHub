import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, renderHook, screen } from "@testing-library/react"

// The real file, not the React Router stand-in from vitest.config.mjs.
import { Link, Navigate, NavLink, useLocation, useNavigate, useParams, useSearchParams } from "../lib/router.jsx"

// A small fake of Next.js's router, so we can see what our helpers ask it to do.
const next = vi.hoisted(() => ({
    router: { push: vi.fn(), replace: vi.fn(), back: vi.fn(), forward: vi.fn() },
    pathname: "/community",
    query: "",
    params: { id: "7" },
}))

vi.mock("next/navigation", () => ({
    useRouter: () => next.router,
    usePathname: () => next.pathname,
    useSearchParams: () => new URLSearchParams(next.query),
    useParams: () => next.params,
}))

// next/link renders an <a> and handles the click itself, like Next.js does.
vi.mock("next/link", async () => {
    const { createElement } = await import("react")
    return {
        default: ({ href, replace, ...props }) =>
            createElement("a", {
                ...props,
                href,
                "data-replace": replace ? "true" : undefined,
                onClick: (event) => {
                    props.onClick?.(event)
                    event.preventDefault()
                },
            }),
    }
})

beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    next.pathname = "/community"
    next.query = ""
    next.params = { id: "7" }
})

describe("useNavigate", () => {
    it("opens a page, or replaces the current one", () => {
        const { result } = renderHook(() => useNavigate())

        result.current("/rider/garage")
        result.current("/login", { replace: true })

        expect(next.router.push).toHaveBeenCalledWith("/rider/garage")
        expect(next.router.replace).toHaveBeenCalledWith("/login")
    })

    it("goes back and forward in the history", () => {
        const { result } = renderHook(() => useNavigate())

        result.current(-1)
        result.current(1)

        expect(next.router.back).toHaveBeenCalledOnce()
        expect(next.router.forward).toHaveBeenCalledOnce()
    })

    it("passes state to the page it opens, and only to that page", () => {
        renderHook(() => useNavigate()).result.current("/login?next=1", { state: { from: "/community" } })

        next.pathname = "/login"
        expect(renderHook(() => useLocation()).result.current.state).toEqual({ from: "/community" })

        next.pathname = "/register"
        expect(renderHook(() => useLocation()).result.current.state).toBeNull()
    })

    it("forgets old state when a page is opened without any", () => {
        const { result } = renderHook(() => useNavigate())
        result.current("/messages", { state: { recipient: { id: 3 } } })
        result.current("/messages")

        next.pathname = "/messages"
        expect(renderHook(() => useLocation()).result.current.state).toBeNull()
    })
})

describe("useLocation", () => {
    it("describes the current address", () => {
        next.pathname = "/messages"
        next.query = "with=12"

        const { result } = renderHook(() => useLocation())

        expect(result.current).toEqual({
            pathname: "/messages",
            search: "?with=12",
            hash: "",
            state: null,
            key: "/messages?with=12",
        })
    })

    it("has no search part when the address has no query", () => {
        expect(renderHook(() => useLocation()).result.current.search).toBe("")
    })

    it("treats unreadable saved state as no state", () => {
        sessionStorage.setItem("ridehub:navigation-state", "not json")
        expect(renderHook(() => useLocation()).result.current.state).toBeNull()
    })
})

describe("useParams", () => {
    it("returns the [id] part of the address", () => {
        expect(renderHook(() => useParams()).result.current).toEqual({ id: "7" })
    })

    it("returns an empty object when there are no params", () => {
        next.params = null
        expect(renderHook(() => useParams()).result.current).toEqual({})
    })
})

describe("useSearchParams", () => {
    it("reads and changes the query", () => {
        next.pathname = "/messages"
        next.query = "with=3"
        const { result } = renderHook(() => useSearchParams())
        const [searchParams, setSearchParams] = result.current

        expect(searchParams.get("with")).toBe("3")

        setSearchParams({ with: "12" })
        setSearchParams({ with: "4" }, { replace: true })
        setSearchParams((current) => {
            current.delete("with")
            return current
        })

        expect(next.router.push).toHaveBeenNthCalledWith(1, "/messages?with=12")
        expect(next.router.replace).toHaveBeenCalledWith("/messages?with=4")
        expect(next.router.push).toHaveBeenNthCalledWith(2, "/messages")
    })
})

describe("Link", () => {
    it("links to the page and saves its state when clicked", () => {
        render(<Link to="/login" state={{ from: "/mechanics" }}>Log in</Link>)

        fireEvent.click(screen.getByRole("link", { name: "Log in" }))

        expect(screen.getByRole("link")).toHaveAttribute("href", "/login")
        next.pathname = "/login"
        expect(renderHook(() => useLocation()).result.current.state).toEqual({ from: "/mechanics" })
    })

    it("runs its own click handler, and saves nothing if that handler cancels the click", () => {
        const onClick = vi.fn((event) => event.preventDefault())
        render(<Link to="/login" state={{ from: "/x" }} onClick={onClick}>Log in</Link>)

        fireEvent.click(screen.getByRole("link"))

        expect(onClick).toHaveBeenCalledOnce()
        expect(sessionStorage.getItem("ridehub:navigation-state")).toBeNull()
    })

    it("can replace the current page", () => {
        render(<Link to="/rider" replace>Home</Link>)
        expect(screen.getByRole("link")).toHaveAttribute("data-replace", "true")
    })
})

describe("NavLink", () => {
    it("marks the open page, and its sub-pages unless end is set", () => {
        next.pathname = "/rider/garage/7"
        render(
            <>
                <NavLink to="/rider/garage" className={({ isActive }) => (isActive ? "on" : "off")}>Garage</NavLink>
                <NavLink to="/rider" end className="plain">Overview</NavLink>
            </>
        )

        expect(screen.getByRole("link", { name: "Garage" })).toHaveAttribute("aria-current", "page")
        expect(screen.getByRole("link", { name: "Garage" })).toHaveClass("on")
        expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current")
        expect(screen.getByRole("link", { name: "Overview" })).toHaveClass("plain")
    })

    it("can draw its content from the active state", () => {
        next.pathname = "/rider"
        render(<NavLink to="/rider" end>{({ isActive }) => (isActive ? "Here" : "Elsewhere")}</NavLink>)
        expect(screen.getByRole("link")).toHaveTextContent("Here")
    })
})

describe("Navigate", () => {
    it("redirects once, with its state", () => {
        const { rerender } = render(<Navigate to="/login" replace state={{ from: "/rider" }} />)
        rerender(<Navigate to="/login" replace state={{ from: "/rider" }} />)

        expect(next.router.replace).toHaveBeenCalledOnce()
        expect(next.router.replace).toHaveBeenCalledWith("/login")
        next.pathname = "/login"
        expect(renderHook(() => useLocation()).result.current.state).toEqual({ from: "/rider" })
    })
})