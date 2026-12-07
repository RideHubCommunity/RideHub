"use client"

// The routing tools our pages use (Link, NavLink, Navigate, useNavigate, useLocation,
// useParams, useSearchParams), built on Next.js's own router: next/link and next/navigation.
// The pages were first written for React Router, so this keeps the same names and arguments.
import NextLink from "next/link"
import {
    useParams as useNextParams,
    usePathname,
    useRouter,
    useSearchParams as useNextSearchParams,
} from "next/navigation"
import { forwardRef, useCallback, useEffect, useMemo, useRef } from "react"

// Some pages pass a little information to the next page, for example where to return after
// logging in, or which seller to message. Next.js has no place for that, so it is kept in
// sessionStorage, together with the page it was meant for.
const STATE_KEY = "ridehub:navigation-state"

function pathOf(to) {
    return to.split(/[?#]/)[0]
}

export function rememberState(to, state) {
    try {
        if (state === undefined) {
            sessionStorage.removeItem(STATE_KEY)
        } else {
            sessionStorage.setItem(STATE_KEY, JSON.stringify({ pathname: pathOf(to), state }))
        }
    } catch {
        // Storage can be turned off (private browsing). The next page then just gets no state.
    }
}

function stateFor(pathname) {
    try {
        const saved = JSON.parse(sessionStorage.getItem(STATE_KEY))
        return saved?.pathname === pathname ? saved.state : null
    } catch {
        return null
    }
}

// navigate("/messages", { state }), navigate("/login", { replace: true }) or navigate(-1).
export function useNavigate() {
    const router = useRouter()

    return useCallback(
        (to, { replace = false, state } = {}) => {
            if (typeof to === "number") {
                if (to < 0) router.back()
                else router.forward()
                return
            }

            rememberState(to, state)
            if (replace) router.replace(to)
            else router.push(to)
        },
        [router]
    )
}

// The current address, plus the state a previous page sent here.
// key changes on every navigation, so open menus can close.
export function useLocation() {
    const pathname = usePathname()
    const query = useNextSearchParams().toString()

    return useMemo(
        () => ({
            pathname,
            search: query ? `?${query}` : "",
            hash: "",
            state: stateFor(pathname),
            key: `${pathname}?${query}`,
        }),
        [pathname, query]
    )
}

// The [id] part of addresses like /rider/garage/[id].
export function useParams() {
    return useNextParams() ?? {}
}

// [searchParams, setSearchParams], e.g. setSearchParams({ with: "12" }) opens /messages?with=12.
export function useSearchParams() {
    const searchParams = useNextSearchParams()
    const pathname = usePathname()
    const router = useRouter()

    const setSearchParams = useCallback(
        (next, { replace = false } = {}) => {
            const value = typeof next === "function" ? next(new URLSearchParams(searchParams.toString())) : next
            const query = new URLSearchParams(value).toString()
            const href = query ? `${pathname}?${query}` : pathname

            if (replace) router.replace(href)
            else router.push(href)
        },
        [searchParams, pathname, router]
    )

    return [searchParams, setSearchParams]
}

// A link to another RideHub page. Next.js loads the page without reloading the website.
export const Link = forwardRef(function Link({ to, state, replace, onClick, ...props }, ref) {
    return (
        <NextLink
            ref={ref}
            href={to}
            replace={replace}
            onClick={(event) => {
                onClick?.(event)
                if (!event.defaultPrevented) rememberState(to, state)
            }}
            {...props}
        />
    )
})

// A menu link that knows when its page is open. "end" means only this exact address counts,
// so "Overview" (/rider) isn't highlighted on /rider/garage.
export const NavLink = forwardRef(function NavLink({ to, end = false, className, children, ...props }, ref) {
    const pathname = usePathname()
    const isActive = end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)

    return (
        <Link
            ref={ref}
            to={to}
            aria-current={isActive ? "page" : undefined}
            className={typeof className === "function" ? className({ isActive }) : className}
            {...props}
        >
            {typeof children === "function" ? children({ isActive }) : children}
        </Link>
    )
})

// Sends the browser to another page as soon as it is shown (used for login redirects).
export function Navigate({ to, replace = false, state }) {
    const navigate = useNavigate()
    const sent = useRef(false)

    useEffect(() => {
        if (sent.current) return
        sent.current = true
        navigate(to, { replace, state })
    }, [navigate, to, replace, state])

    return null
}