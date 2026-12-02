import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import PostEditForm from "@/components/community/PostEditForm"
import { api } from "@/api/client"

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    api: {
      put: vi.fn(),
    },
  }
})

const onSaved = vi.fn()
const onCancel = vi.fn()

const originalPost = {
  id: 101,
  content: "Great ride today!",
  image_url: "https://example.com/original.jpg",
}

const updatedPost = {
  ...originalPost,
  content: "Updated ride story",
}

function renderEditForm(post = originalPost) {
  return render(
    <PostEditForm
      post={post}
      onSaved={onSaved}
      onCancel={onCancel}
    />
  )
}

function contentField() {
  return screen.getByLabelText(/post text/i)
}

function photoField() {
  return screen.getByLabelText(/photo link/i)
}

function saveButton() {
  return screen.getByRole("button", { name: /^save$/i })
}

function cancelButton() {
  return screen.getByRole("button", { name: /^cancel$/i })
}

describe("PostEditForm", () => {
  beforeEach(() => {
    vi.resetAllMocks()

    api.put.mockResolvedValue({
      data: updatedPost,
    })
  })

  it("renders the post editing form", () => {
    renderEditForm()

    expect(contentField()).toBeInTheDocument()
    expect(photoField()).toBeInTheDocument()
    expect(saveButton()).toBeInTheDocument()
    expect(cancelButton()).toBeInTheDocument()
  })

  it("displays the original post content", () => {
    renderEditForm()

    expect(contentField()).toHaveValue(
      "Great ride today!"
    )
  })

  it("displays the original photo URL", () => {
    renderEditForm()

    expect(photoField()).toHaveValue(
      "https://example.com/original.jpg"
    )
  })

  it("displays an empty photo field when no photo exists", () => {
    renderEditForm({
      ...originalPost,
      image_url: null,
    })

    expect(photoField()).toHaveValue("")
  })

  it("allows the user to edit post content", async () => {
    const user = userEvent.setup()
    renderEditForm()

    await user.clear(contentField())
    await user.type(contentField(), "Updated ride story")

    expect(contentField()).toHaveValue(
      "Updated ride story"
    )
  })

  it("rejects empty post content", async () => {
    const user = userEvent.setup()
    renderEditForm()

    await user.clear(contentField())
    await user.click(saveButton())

    expect(screen.getByRole("alert")).toHaveTextContent(
      "A post can't be empty."
    )

    expect(api.put).not.toHaveBeenCalled()
  })

  it("rejects whitespace-only post content", async () => {
    const user = userEvent.setup()
    renderEditForm()

    await user.clear(contentField())
    await user.type(contentField(), "   ")
    await user.click(saveButton())

    expect(screen.getByRole("alert")).toHaveTextContent(
      "A post can't be empty."
    )

    expect(api.put).not.toHaveBeenCalled()
  })

  it("submits the correct updated post payload", async () => {
    const user = userEvent.setup()
    renderEditForm()

    await user.clear(contentField())
    await user.type(contentField(), "Updated ride story")
    await user.click(saveButton())

    expect(api.put).toHaveBeenCalledWith("/posts/101", {
      content: "Updated ride story",
      image_url: "https://example.com/original.jpg",
    })
  })

  it("trims whitespace from updated content", async () => {
    const user = userEvent.setup()
    renderEditForm()

    await user.clear(contentField())
    await user.type(
      contentField(),
      "  Updated ride story  "
    )

    await user.click(saveButton())

    expect(api.put).toHaveBeenCalledWith("/posts/101", {
      content: "Updated ride story",
      image_url: "https://example.com/original.jpg",
    })
  })

  it("allows the user to replace the photo URL", async () => {
    const user = userEvent.setup()
    renderEditForm()

    await user.clear(photoField())

    await user.type(
      photoField(),
      "https://example.com/new-photo.jpg"
    )

    await user.click(saveButton())

    expect(api.put).toHaveBeenCalledWith("/posts/101", {
      content: "Great ride today!",
      image_url: "https://example.com/new-photo.jpg",
    })
  })

  it("sends a null image URL when removing a photo", async () => {
    const user = userEvent.setup()
    renderEditForm()

    await user.clear(photoField())
    await user.click(saveButton())

    expect(api.put).toHaveBeenCalledWith("/posts/101", {
      content: "Great ride today!",
      image_url: null,
    })
  })

  it("calls onSaved with the updated post", async () => {
    const user = userEvent.setup()
    renderEditForm()

    await user.clear(contentField())
    await user.type(contentField(), "Updated ride story")
    await user.click(saveButton())

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledTimes(1)
      expect(onSaved).toHaveBeenCalledWith(updatedPost)
    })
  })

  it("disables the Save button while saving", async () => {
    api.put.mockReturnValue(new Promise(() => {}))

    const user = userEvent.setup()
    renderEditForm()

    await user.click(saveButton())

    const button = screen.getByRole("button", {
      name: /saving/i,
    })

    expect(button).toBeDisabled()

    await user.click(button)

    expect(api.put).toHaveBeenCalledTimes(1)
  })

  it("displays API errors and preserves edits for retry", async () => {
    api.put.mockRejectedValue({
      response: {
        status: 500,
        data: {
          detail: "Unable to update post",
        },
      },
    })

    const user = userEvent.setup()
    renderEditForm()

    await user.clear(contentField())
    await user.type(contentField(), "Updated ride story")
    await user.click(saveButton())

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Unable to update post")

    expect(contentField()).toHaveValue(
      "Updated ride story"
    )

    expect(saveButton()).toBeEnabled()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it("cancels editing without submitting changes", async () => {
    const user = userEvent.setup()
    renderEditForm()

    await user.clear(contentField())
    await user.type(contentField(), "Unsaved changes")
    await user.click(cancelButton())

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(api.put).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })
})
