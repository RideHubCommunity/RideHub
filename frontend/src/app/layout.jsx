import { connection } from "next/server"

import Providers from "@/app/providers"
import "@/index.css"

export const metadata = {
    title: "RideHub",
    description: "A home for motorcycle riders and the shops that keep them moving.",
    icons: { icon: "/favicon.svg" },
}

export const viewport = {
    colorScheme: "dark",
}

// The root layout wraps every page, like index.html did with Vite.
export default async function RootLayout({ children }) {
    // Render every page per request, so src/proxy.js can give each one a fresh security nonce.
    await connection()

    return (
        <html lang="en" className="dark">
            <body>
                <Providers>{children}</Providers>
            </body>
        </html>
    )
}