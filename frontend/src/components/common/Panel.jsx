import { useId } from "react"

// A bordered block with a heading, for the sections of detail pages.


// action is an optional link or button shown on the right 
export default function Panel({ title, action, className = "", children }) {
    // useId makes a unique id, so the section can be named by its heading.
    const headingId = useId()

    return (
        <section
            aria-labelledby={headingId}
            className={`border border-white/10 bg-[#111111] p-6 ${className}`}
        >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
                <h2 id={headingId} className="text-xl font-semibold uppercase italic tracking-tight">
                    {title}
                </h2>
                {action}
            </div>
            <div className="mt-4">{children}</div>
        </section>
    )
}