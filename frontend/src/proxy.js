import { NextResponse } from "next/server"

// Runs before every page request. It makes a new random nonce and a Content Security Policy
// that only lets the browser run scripts carrying that nonce. Next.js adds the nonce to its
// own scripts, so an injected script (cross-site scripting) is blocked.
export function proxy(request) {
    const nonce = Buffer.from(crypto.randomUUID()).toString("base64")
    const isDev = process.env.NODE_ENV === "development"

    const policy = [
        "default-src 'self'",
        // 'unsafe-eval' only while developing: React uses it for better error messages.
        `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
        // Dialogs and drawers set small inline styles.
        "style-src 'self' 'unsafe-inline'",
        // Profile, motorcycle and listing photos can come from other HTTPS sites.
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        // In Docker the API is on the same address (/api). While developing it runs on port 8000.
        `connect-src 'self'${isDev ? " http://localhost:8000" : ""}`,
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ].join("; ")

    // Next.js reads the nonce from the request's policy while it renders the page.
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set("x-nonce", nonce)
    requestHeaders.set("Content-Security-Policy", policy)

    const response = NextResponse.next({ request: { headers: requestHeaders } })
    response.headers.set("Content-Security-Policy", policy)
    return response
}

export const config = {
    matcher: [
        {
            // Pages only: not API calls, Next.js's static files or the icon.
            source: "/((?!api|_next/static|_next/image|favicon.svg).*)",
            // Skip the background prefetches that next/link makes.
            missing: [
                { type: "header", key: "next-router-prefetch" },
                { type: "header", key: "purpose", value: "prefetch" },
            ],
        },
    ],
}