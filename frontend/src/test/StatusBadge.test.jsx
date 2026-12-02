
import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"

import StatusBadge from "@/components/appointments/StatusBadge"

// --------------------------------------------------
// Test data
// --------------------------------------------------

const statuses = [
    [
        "pending",
        "Pending",
        "bg-[#2e2617]",
        "text-[#d9b26f]",
    ],
    [
        "confirmed",
        "Approved",
        "bg-[#1b2a1e]",
        "text-[#8fc79a]",
    ],
    [
        "declined",
        "Declined",
        "bg-[#2e181b]",
        "text-[#e0787f]",
    ],
    [
        "completed",
        "Completed",
        "bg-white/10",
        "text-[#b8b7b2]",
    ],
    [
        "cancelled",
        "Cancelled",
        "bg-[#2e181b]",
        "text-[#e0787f]",
    ],
]

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("StatusBadge", () => {

    // --------------------------------------------------
    // Status labels — 5 tests
    // --------------------------------------------------

    it.each(statuses)(
        "displays the correct label for %s",
        (status, label) => {
            render(
                <StatusBadge status={status} />
            )

            expect(
                screen.getByText(label, {
                    exact: true,
                })
            ).toBeInTheDocument()
        }
    )

    // --------------------------------------------------
    // Status colors — 5 tests
    // --------------------------------------------------

    it.each(statuses)(
        "applies the correct color classes for %s",
        (status, label, background, textColor) => {
            render(
                <StatusBadge status={status} />
            )

            expect(
                screen.getByText(label, {
                    exact: true,
                })
            ).toHaveClass(
                background,
                textColor
            )
        }
    )

    // --------------------------------------------------
    // Structure and shared styling — 4 tests
    // --------------------------------------------------

    it("renders the status inside a span", () => {
        render(
            <StatusBadge status="pending" />
        )

        expect(
            screen.getByText("Pending").tagName
        ).toBe("SPAN")
    })

    it("applies uppercase status styling", () => {
        render(
            <StatusBadge status="pending" />
        )

        expect(
            screen.getByText("Pending")
        ).toHaveClass("uppercase")
    })

    it("applies consistent font weight and letter spacing", () => {
        render(
            <StatusBadge status="confirmed" />
        )

        expect(
            screen.getByText("Approved")
        ).toHaveClass(
            "font-semibold",
            "tracking-[0.15em]"
        )
    })

    it("applies consistent badge spacing and sizing", () => {
        render(
            <StatusBadge status="completed" />
        )

        expect(
            screen.getByText("Completed")
        ).toHaveClass(
            "inline-block",
            "px-2.5",
            "py-1",
            "text-[10px]"
        )
    })

    // --------------------------------------------------
    // Dynamic updates — 3 tests
    // --------------------------------------------------

    it("updates the label when a pending appointment is approved", () => {
        const { rerender } = render(
            <StatusBadge status="pending" />
        )

        rerender(
            <StatusBadge status="confirmed" />
        )

        expect(
            screen.getByText("Approved")
        ).toBeInTheDocument()

        expect(
            screen.queryByText("Pending")
        ).not.toBeInTheDocument()
    })

    it("replaces the previous status colors when the status changes", () => {
        const { rerender } = render(
            <StatusBadge status="pending" />
        )

        rerender(
            <StatusBadge status="confirmed" />
        )

        const badge = screen.getByText(
            "Approved"
        )

        expect(badge).toHaveClass(
            "bg-[#1b2a1e]",
            "text-[#8fc79a]"
        )

        expect(badge).not.toHaveClass(
            "bg-[#2e2617]"
        )

        expect(badge).not.toHaveClass(
            "text-[#d9b26f]"
        )
    })

    it("updates a confirmed appointment to completed", () => {
        const { rerender } = render(
            <StatusBadge status="confirmed" />
        )

        rerender(
            <StatusBadge status="completed" />
        )

        expect(
            screen.getByText("Completed")
        ).toHaveClass(
            "bg-white/10",
            "text-[#b8b7b2]"
        )

        expect(
            screen.queryByText("Approved")
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Multiple badges — 1 test
    // --------------------------------------------------

    it("renders multiple independent appointment statuses", () => {
        render(
            <>
                <StatusBadge status="pending" />
                <StatusBadge status="confirmed" />
                <StatusBadge status="declined" />
                <StatusBadge status="completed" />
                <StatusBadge status="cancelled" />
            </>
        )

        for (const [, label] of statuses) {
            expect(
                screen.getByText(label, {
                    exact: true,
                })
            ).toBeInTheDocument()
        }
    })
})

