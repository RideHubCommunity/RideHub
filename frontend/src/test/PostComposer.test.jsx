import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import PostComposer from "@/components/community/PostComposer"
import { api } from "@/api/client"

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    api: {
      post: vi.fn(),
    },
  }
})

const onPosted = vi.fn()

const createdPost = {
  id: 101,
  content: "Great ride today!",
  image_url: null,
}

function renderComposer() {
  return render(<PostComposer onPosted={onPosted} />)
}

function contentField() {
  return screen.getByLabelText(/share with the community/i)
}

function postButton() {
  return screen.getByRole("button", { name: /^post$/i })
}

function photoButton() {
  return screen.getByRole("button", { name: /^photo$/i })
}

describe("PostComposer", () => {
  beforeEach(() => {
    vi.resetAllMocks()

    api.post.mockResolvedValue({
      data: createdPost,
    })
  })

  it("renders the community post composer", () => {
    renderComposer()

    expect(contentField()).toBeInTheDocument()
    expect(postButton()).toBeInTheDocument()
    expect(photoButton()).toBeInTheDocument()
  })

  it("allows the user to enter post content", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "Great ride today!")

    expect(contentField()).toHaveValue("Great ride today!")
  })

  it("rejects an empty post", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.click(postButton())

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Write something first."
    )

    expect(api.post).not.toHaveBeenCalled()
  })

  it("rejects whitespace-only content", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "   ")
    await user.click(postButton())

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Write something first."
    )

    expect(api.post).not.toHaveBeenCalled()
  })

  it("hides the photo field by default", () => {
    renderComposer()

    expect(
      screen.queryByLabelText(/photo link/i)
    ).not.toBeInTheDocument()

    expect(photoButton()).toHaveAttribute(
      "aria-expanded",
      "false"
    )
  })

  it("shows the photo field when Photo is clicked", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.click(photoButton())

    expect(
      screen.getByLabelText(/photo link/i)
    ).toBeInTheDocument()

    expect(photoButton()).toHaveAttribute(
      "aria-expanded",
      "true"
    )
  })

  it("hides the photo field when Photo is clicked again", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.click(photoButton())
    await user.click(photoButton())

    expect(
      screen.queryByLabelText(/photo link/i)
    ).not.toBeInTheDocument()

    expect(photoButton()).toHaveAttribute(
      "aria-expanded",
      "false"
    )
  })

  it("submits a text-only post with the correct payload", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "Great ride today!")
    await user.click(postButton())

    expect(api.post).toHaveBeenCalledWith("/posts", {
      content: "Great ride today!",
    })
  })

  it("trims whitespace from post content", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "  Great ride today!  ")
    await user.click(postButton())

    expect(api.post).toHaveBeenCalledWith("/posts", {
      content: "Great ride today!",
    })
  })

  it("includes the photo URL when provided", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "Great ride today!")
    await user.click(photoButton())

    await user.type(
      screen.getByLabelText(/photo link/i),
      "https://example.com/motorcycle.jpg"
    )

    await user.click(postButton())

    expect(api.post).toHaveBeenCalledWith("/posts", {
      content: "Great ride today!",
      image_url: "https://example.com/motorcycle.jpg",
    })
  })

  it("omits the photo URL when the field is empty", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "Great ride today!")
    await user.click(photoButton())
    await user.click(postButton())

    expect(api.post).toHaveBeenCalledWith("/posts", {
      content: "Great ride today!",
    })
  })

  it("calls onPosted with the created post", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "Great ride today!")
    await user.click(postButton())

    await waitFor(() => {
      expect(onPosted).toHaveBeenCalledTimes(1)
      expect(onPosted).toHaveBeenCalledWith(createdPost)
    })
  })

  it("clears the form after successful submission", async () => {
    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "Great ride today!")
    await user.click(photoButton())

    await user.type(
      screen.getByLabelText(/photo link/i),
      "https://example.com/motorcycle.jpg"
    )

    await user.click(postButton())

    await waitFor(() => {
      expect(contentField()).toHaveValue("")
      expect(postButton()).toBeEnabled()
    })

    expect(
      screen.queryByLabelText(/photo link/i)
    ).not.toBeInTheDocument()

    await user.click(photoButton())

    expect(
      screen.getByLabelText(/photo link/i)
    ).toHaveValue("")
  })

  it("disables submission while a post is being created", async () => {
    api.post.mockReturnValue(new Promise(() => {}))

    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "Great ride today!")
    await user.click(postButton())

    const button = screen.getByRole("button", {
      name: /posting/i,
    })

    expect(button).toBeDisabled()

    await user.click(button)

    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it("displays API errors and preserves content for retry", async () => {
    api.post.mockRejectedValue({
      response: {
        status: 500,
        data: {
          detail: "Unable to create post",
        },
      },
    })

    const user = userEvent.setup()
    renderComposer()

    await user.type(contentField(), "Great ride today!")
    await user.click(postButton())

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Unable to create post")

    expect(contentField()).toHaveValue("Great ride today!")
    expect(postButton()).toBeEnabled()
    expect(onPosted).not.toHaveBeenCalled()
  })
})
