
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
    render,
    screen,
    within,
    waitFor,
    act,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import ReviewSection from "@/components/appointments/ReviewSection"
import { api } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"

// --------------------------------------------------
// API mocks
// --------------------------------------------------

vi.mock("@/api/client", async (importOriginal) => {
    const actual = await importOriginal()

    return {
        ...actual,
        api: {
            ...actual.api,
            post: vi.fn(),
        },
    }
})

vi.mock("@/api/fetchAllPages", () => ({
    fetchAllPages: vi.fn(),
}))

// --------------------------------------------------
// Test data
// --------------------------------------------------

const appointment = {
    id: 401,
    shop_id: 201,
    status: "completed",
}

const existingReview = {
    id: 601,
    appointment_id: 401,
    rating: 4,
    comment: "Excellent service and friendly staff.",
}

const unrelatedReview = {
    id: 602,
    appointment_id: 999,
    rating: 2,
    comment: "This review belongs to another appointment.",
}

const savedReview = {
    id: 603,
    appointment_id: 401,
    rating: 5,
    comment: "Great service!",
}

const serverError = {
    response: {
        status: 400,
        data: {
            detail: "Unable to post review.",
        },
    },
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function deferred() {
    let resolve
    let reject

    const promise = new Promise((res, rej) => {
        resolve = res
        reject = rej
    })

    return { promise, resolve, reject }
}

function renderReview(item = appointment) {
    return render(
        <ReviewSection appointment={item} />
    )
}

async function renderForm() {
    renderReview()

    await screen.findByRole("button", {
        name: "Post review",
    })
}

function getRegion() {
    return screen.getByRole("region", {
        name: "Your review",
    })
}

function ratingInput(rating) {
    return screen.getByRole("radio", {
        name: `${rating} out of 5`,
    })
}

function commentInput() {
    return screen.getByLabelText(
        "Comment (optional)"
    )
}

function postButton() {
    return screen.getByRole("button", {
        name: "Post review",
    })
}

async function selectRating(user, rating = 5) {
    await user.click(
        ratingInput(rating)
    )
}

async function submitReview(
    user,
    rating = 5,
    comment = ""
) {
    await selectRating(user, rating)

    if (comment) {
        await user.type(
            commentInput(),
            comment
        )
    }

    await user.click(postButton())
}

// --------------------------------------------------
// Reset mocks
// --------------------------------------------------

beforeEach(() => {
    vi.resetAllMocks()

    fetchAllPages.mockResolvedValue([])
    api.post.mockResolvedValue({
        data: savedReview,
    })
})

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("ReviewSection", () => {

    // --------------------------------------------------
    // Loading and retrieving reviews - 6 tests
    // --------------------------------------------------

    it("renders the Your review section", async () => {
        renderReview()

        expect(
            getRegion()
        ).toBeInTheDocument()

        await screen.findByRole("button", {
            name: "Post review",
        })
    })

    it("displays a loading message while retrieving reviews", async () => {
        const request = deferred()

        fetchAllPages.mockReturnValue(
            request.promise
        )

        renderReview()

        expect(
            screen.getByRole("status")
        ).toHaveTextContent(
            /Checking for your review/i
        )

        await act(async () => {
            request.resolve([])
        })
    })

    it("retrieves reviews from the correct shop endpoint", async () => {
        await renderForm()

        expect(
            fetchAllPages
        ).toHaveBeenCalledWith(
            "/shops/201/reviews"
        )

        expect(
            fetchAllPages
        ).toHaveBeenCalledTimes(1)
    })

    it("displays the review form when no reviews exist", async () => {
        await renderForm()

        expect(
            postButton()
        ).toBeInTheDocument()
    })

    it("ignores reviews belonging to other appointments", async () => {
        fetchAllPages.mockResolvedValue([
            unrelatedReview,
        ])

        await renderForm()

        expect(
            postButton()
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                unrelatedReview.comment
            )
        ).not.toBeInTheDocument()
    })

    it("finds the matching appointment review among multiple reviews", async () => {
        fetchAllPages.mockResolvedValue([
            unrelatedReview,
            existingReview,
        ])

        renderReview()

        expect(
            await screen.findByText(
                existingReview.comment
            )
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                unrelatedReview.comment
            )
        ).not.toBeInTheDocument()
    })

    // --------------------------------------------------
    // Existing review display - 5 tests
    // --------------------------------------------------

    it("displays the existing review rating", async () => {
        fetchAllPages.mockResolvedValue([
            existingReview,
        ])

        renderReview()

        expect(
            await screen.findByRole("img", {
                name: "4 out of 5 stars",
            })
        ).toBeInTheDocument()
    })

    it("displays the existing review comment", async () => {
        fetchAllPages.mockResolvedValue([
            existingReview,
        ])

        renderReview()

        expect(
            await screen.findByText(
                existingReview.comment
            )
        ).toBeInTheDocument()
    })

    it("does not display a second review form when a review already exists", async () => {
        fetchAllPages.mockResolvedValue([
            existingReview,
        ])

        renderReview()

        await screen.findByRole("img", {
            name: "4 out of 5 stars",
        })

        expect(
            screen.queryByRole("button", {
                name: "Post review",
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryAllByRole("radio")
        ).toHaveLength(0)
    })

    it("displays an existing rating without a comment", async () => {
        fetchAllPages.mockResolvedValue([
            {
                ...existingReview,
                comment: null,
            },
        ])

        renderReview()

        expect(
            await screen.findByRole("img", {
                name: "4 out of 5 stars",
            })
        ).toBeInTheDocument()

        expect(
            screen.queryByText(
                existingReview.comment
            )
        ).not.toBeInTheDocument()
    })

    it("renders five stars with the correct number filled", async () => {
        fetchAllPages.mockResolvedValue([
            existingReview,
        ])

        renderReview()

        const rating = await screen.findByRole(
            "img",
            {
                name: "4 out of 5 stars",
            }
        )

        const stars = Array.from(
            rating.querySelectorAll("svg")
        )

        expect(stars).toHaveLength(5)

        const filled = stars.filter((star) =>
            star.classList.contains(
                "fill-[#d9b26f]"
            )
        )

        expect(filled).toHaveLength(4)
    })

    // --------------------------------------------------
    // Review form and star selection - 9 tests
    // --------------------------------------------------

    it("displays an accessible rating group", async () => {
        await renderForm()

        expect(
            screen.getByRole("group", {
                name: "Your rating",
            })
        ).toBeInTheDocument()
    })

    it("displays five rating radio buttons", async () => {
        await renderForm()

        expect(
            within(getRegion()).getAllByRole(
                "radio"
            )
        ).toHaveLength(5)
    })

    it("provides accessible names for all five rating choices", async () => {
        await renderForm()

        for (let rating = 1; rating <= 5; rating++) {
            expect(
                ratingInput(rating)
            ).toBeInTheDocument()
        }
    })

    it("starts with no rating selected", async () => {
        await renderForm()

        for (const radio of screen.getAllByRole("radio")) {
            expect(radio).not.toBeChecked()
        }
    })

    it("allows the rider to select a rating", async () => {
        const user = userEvent.setup()

        await renderForm()
        await selectRating(user, 4)

        expect(
            ratingInput(4)
        ).toBeChecked()
    })

    it("allows the rider to change the selected rating", async () => {
        const user = userEvent.setup()

        await renderForm()

        await selectRating(user, 2)
        await selectRating(user, 5)

        expect(
            ratingInput(5)
        ).toBeChecked()

        expect(
            ratingInput(2)
        ).not.toBeChecked()
    })

    it("allows only one rating to be selected at a time", async () => {
        const user = userEvent.setup()

        await renderForm()
        await selectRating(user, 3)

        const selected = screen
            .getAllByRole("radio")
            .filter((radio) => radio.checked)

        expect(selected).toHaveLength(1)

        expect(selected[0]).toBe(
            ratingInput(3)
        )
    })

    it("provides an optional comment field", async () => {
        await renderForm()

        expect(
            commentInput()
        ).toBeInTheDocument()

        expect(
            commentInput()
        ).not.toBeRequired()

        expect(
            commentInput()
        ).toHaveValue("")
    })

    it("allows the rider to enter a review comment", async () => {
        const user = userEvent.setup()

        await renderForm()

        await user.type(
            commentInput(),
            "Very helpful mechanic."
        )

        expect(
            commentInput()
        ).toHaveValue(
            "Very helpful mechanic."
        )
    })

    // --------------------------------------------------
    // Validation - 3 tests
    // --------------------------------------------------

    it("requires a rating before submitting a review", async () => {
        const user = userEvent.setup()

        await renderForm()
        await user.click(postButton())

        expect(
            screen.getByRole("alert")
        ).toHaveTextContent(
            "Choose a rating from 1 to 5 stars."
        )
    })

    it("does not send an API request when no rating is selected", async () => {
        const user = userEvent.setup()

        await renderForm()
        await user.click(postButton())

        expect(
            api.post
        ).not.toHaveBeenCalled()
    })

    it("does not accept a comment alone without a rating", async () => {
        const user = userEvent.setup()

        await renderForm()

        await user.type(
            commentInput(),
            "Good service."
        )

        await user.click(postButton())

        expect(
            screen.getByRole("alert")
        ).toHaveTextContent(
            "Choose a rating from 1 to 5 stars."
        )

        expect(
            api.post
        ).not.toHaveBeenCalled()
    })

    // --------------------------------------------------
    // API submission and payload - 9 tests
    // --------------------------------------------------

    it.each([1, 2, 3, 4, 5])(
        "submits a valid rating of %s",
        async (rating) => {
            const user = userEvent.setup()

            api.post.mockResolvedValue({
                data: {
                    ...savedReview,
                    rating,
                    comment: null,
                },
            })

            await renderForm()
            await submitReview(user, rating)

            expect(
                api.post
            ).toHaveBeenCalledWith(
                "/shops/201/reviews",
                {
                    appointment_id: 401,
                    rating,
                }
            )

            await screen.findByRole("img", {
                name: `${rating} out of 5 stars`,
            })
        }
    )

    it("includes the optional comment in the review payload", async () => {
        const user = userEvent.setup()

        await renderForm()

        await submitReview(
            user,
            5,
            "Great service!"
        )

        expect(
            api.post
        ).toHaveBeenCalledWith(
            "/shops/201/reviews",
            {
                appointment_id: 401,
                rating: 5,
                comment: "Great service!",
            }
        )

        await screen.findByRole("img", {
            name: "5 out of 5 stars",
        })
    })

    it("trims leading and trailing whitespace from comments", async () => {
        const user = userEvent.setup()

        await renderForm()

        await submitReview(
            user,
            5,
            "   Great service!   "
        )

        expect(
            api.post
        ).toHaveBeenCalledWith(
            "/shops/201/reviews",
            {
                appointment_id: 401,
                rating: 5,
                comment: "Great service!",
            }
        )

        await screen.findByRole("img", {
            name: "5 out of 5 stars",
        })
    })

    it("omits whitespace-only comments from the payload", async () => {
        const user = userEvent.setup()

        await renderForm()

        await submitReview(
            user,
            5,
            "   "
        )

        expect(
            api.post
        ).toHaveBeenCalledWith(
            "/shops/201/reviews",
            {
                appointment_id: 401,
                rating: 5,
            }
        )

        await screen.findByRole("img", {
            name: "5 out of 5 stars",
        })
    })

    it("uses the selected appointment and shop IDs", async () => {
        const user = userEvent.setup()

        renderReview({
            id: 888,
            shop_id: 777,
            status: "completed",
        })

        await screen.findByRole("button", {
            name: "Post review",
        })

        await submitReview(user, 5)

        expect(
            fetchAllPages
        ).toHaveBeenCalledWith(
            "/shops/777/reviews"
        )

        expect(
            api.post
        ).toHaveBeenCalledWith(
            "/shops/777/reviews",
            {
                appointment_id: 888,
                rating: 5,
            }
        )

        await screen.findByRole("img", {
            name: "5 out of 5 stars",
        })
    })

    // --------------------------------------------------
    // Successful submission - 3 tests
    // --------------------------------------------------

    it("displays a success message after posting a review", async () => {
        const user = userEvent.setup()

        await renderForm()
        await submitReview(user)

        expect(
            await screen.findByText(
                "Thanks! Your review is posted."
            )
        ).toBeInTheDocument()
    })

    it("displays the saved rating and comment returned by the API", async () => {
        const user = userEvent.setup()

        await renderForm()

        await submitReview(
            user,
            5,
            "Great service!"
        )

        expect(
            await screen.findByRole("img", {
                name: "5 out of 5 stars",
            })
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                savedReview.comment
            )
        ).toBeInTheDocument()
    })

    it("replaces the review form with the saved review without refetching", async () => {
        const user = userEvent.setup()

        await renderForm()
        await submitReview(user)

        await screen.findByRole("img", {
            name: "5 out of 5 stars",
        })

        expect(
            screen.queryByRole("button", {
                name: "Post review",
            })
        ).not.toBeInTheDocument()

        expect(
            screen.queryAllByRole("radio")
        ).toHaveLength(0)

        expect(
            fetchAllPages
        ).toHaveBeenCalledTimes(1)
    })

    // --------------------------------------------------
    // Pending submission - 3 tests
    // --------------------------------------------------

    it("displays Posting while the review request is pending", async () => {
        const user = userEvent.setup()
        const request = deferred()

        api.post.mockReturnValue(
            request.promise
        )

        await renderForm()
        await submitReview(user)

        expect(
            screen.getByRole("button", {
                name: /^Posting/i,
            })
        ).toBeInTheDocument()

        await act(async () => {
            request.resolve({
                data: savedReview,
            })
        })
    })

    it("disables the submit button while posting", async () => {
        const user = userEvent.setup()
        const request = deferred()

        api.post.mockReturnValue(
            request.promise
        )

        await renderForm()
        await submitReview(user)

        expect(
            screen.getByRole("button", {
                name: /^Posting/i,
            })
        ).toBeDisabled()

        await act(async () => {
            request.resolve({
                data: savedReview,
            })
        })
    })

    it("prevents duplicate submission through the disabled button", async () => {
        const user = userEvent.setup()
        const request = deferred()

        api.post.mockReturnValue(
            request.promise
        )

        await renderForm()
        await submitReview(user)

        await user.click(
            screen.getByRole("button", {
                name: /^Posting/i,
            })
        )

        expect(
            api.post
        ).toHaveBeenCalledTimes(1)

        await act(async () => {
            request.resolve({
                data: savedReview,
            })
        })
    })

    // --------------------------------------------------
    // Error handling and retry - 4 tests
    // --------------------------------------------------

    it("displays an error when existing reviews cannot be retrieved", async () => {
        fetchAllPages.mockRejectedValue({
            response: {
                status: 500,
                data: {
                    detail: "Unable to retrieve reviews.",
                },
            },
        })

        renderReview()

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to retrieve reviews."
        )

        expect(
            screen.queryByRole("button", {
                name: "Post review",
            })
        ).not.toBeInTheDocument()
    })

    it("displays an API error when posting fails", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValue(
            serverError
        )

        await renderForm()
        await submitReview(user)

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to post review."
        )
    })

    it("preserves the rating and comment after a failed submission", async () => {
        const user = userEvent.setup()

        api.post.mockRejectedValue(
            serverError
        )

        await renderForm()

        await submitReview(
            user,
            4,
            "Please improve communication."
        )

        await screen.findByRole("alert")

        expect(
            ratingInput(4)
        ).toBeChecked()

        expect(
            commentInput()
        ).toHaveValue(
            "Please improve communication."
        )

        expect(
            postButton()
        ).toBeEnabled()
    })

    it("allows a failed review submission to be retried successfully", async () => {
        const user = userEvent.setup()

        api.post
            .mockRejectedValueOnce(
                serverError
            )
            .mockResolvedValueOnce({
                data: savedReview,
            })

        await renderForm()

        await submitReview(
            user,
            5,
            "Great service!"
        )

        await screen.findByRole("alert")

        await user.click(
            postButton()
        )

        await waitFor(() => {
            expect(
                screen.getByText(
                    "Thanks! Your review is posted."
                )
            ).toBeInTheDocument()
        })

        expect(
            api.post
        ).toHaveBeenCalledTimes(2)

        expect(
            screen.queryByRole("alert")
        ).not.toBeInTheDocument()
    })
})
