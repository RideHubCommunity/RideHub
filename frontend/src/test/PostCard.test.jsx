import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
  MemoryRouter,
  Routes,
  Route,
  useLocation,
} from "react-router-dom"

import PostCard from "@/components/community/PostCard"
import { api } from "@/api/client"

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    api: {
      post: vi.fn(),
      get: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
  }
})

vi.mock("@/components/community/CommentSection", () => ({
  default: ({ onCommentAdded }) => (
    <div>
      <p>Comment section</p>
      <button onClick={onCommentAdded}>
        Simulate new comment
      </button>
    </div>
  ),
}))

const owner = {
  id: 1,
  role: "rider",
  display_name: "Test Rider",
}

const otherUser = {
  id: 2,
  role: "rider",
  display_name: "Another Rider",
}

const originalPost = {
  id: 101,
  user_id: 1,
  author: owner,
  content: "Great ride today!",
  image_url: null,
  created_at: "2026-11-30T12:00:00Z",
  reaction_count: 3,
  comment_count: 2,
}

const onReactedChange = vi.fn()
const onPostChange = vi.fn()
const onDelete = vi.fn()

function LoginDestination() {
  const location = useLocation()

  return (
    <div>
      <h1>Login destination</h1>
      <p>{location.state?.from}</p>
    </div>
  )
}

function renderCard(overrides = {}) {
  return render(
    <MemoryRouter initialEntries={["/community"]}>
      <Routes>
        <Route
          path="/community"
          element={
            <PostCard
              post={originalPost}
              currentUser={otherUser}
              reacted={false}
              onReactedChange={onReactedChange}
              onPostChange={onPostChange}
              onDelete={onDelete}
              highlighted={false}
              {...overrides}
            />
          }
        />
        <Route
          path="/login"
          element={<LoginDestination />}
        />
      </Routes>
    </MemoryRouter>
  )
}

describe("PostCard", () => {
  beforeEach(() => {
    vi.resetAllMocks()

    api.post.mockResolvedValue({ data: {} })
    api.delete.mockResolvedValue({ data: {} })

    api.get.mockResolvedValue({
      data: {
        ...originalPost,
        reaction_count: 4,
      },
    })

    api.put.mockResolvedValue({
      data: {
        ...originalPost,
        content: "Updated ride story",
      },
    })
  })

  it("displays the post author and content", () => {
    renderCard()

    expect(
      screen.getByRole("heading", {
        name: "Test Rider",
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText("Great ride today!")
    ).toBeInTheDocument()
  })

  it("displays the rider account type", () => {
    renderCard()

    expect(
      screen.getByText(/^Rider/i)
    ).toBeInTheDocument()
  })

  it("displays the mechanic shop account type", () => {
    renderCard({
      post: {
        ...originalPost,
        author: {
          ...owner,
          role: "shop",
          display_name: "Test Motorcycle Shop",
        },
      },
    })

    expect(
      screen.getByText(/^Mechanic shop/i)
    ).toBeInTheDocument()
  })

  it("displays appreciation and comment counts", () => {
    renderCard()

    expect(
      screen.getByText("3 appreciations")
    ).toBeInTheDocument()

    expect(
      screen.getByText("2 comments")
    ).toBeInTheDocument()
  })

  it("uses singular labels for counts of one", () => {
    renderCard({
      post: {
        ...originalPost,
        reaction_count: 1,
        comment_count: 1,
      },
    })

    expect(
      screen.getByText("1 appreciation")
    ).toBeInTheDocument()

    expect(
      screen.getByText("1 comment")
    ).toBeInTheDocument()
  })

  it("shows Edit and Delete buttons to the post owner", () => {
    renderCard({ currentUser: owner })

    expect(
      screen.getByRole("button", {
        name: /^edit\s*your post$/i,
      })
    ).toBeInTheDocument()

    expect(
      screen.getByRole("button", {
        name: /^delete\s*your post$/i,
      })
    ).toBeInTheDocument()
  })

  it("hides Edit and Delete from other users", () => {
    renderCard()

    expect(
      screen.queryByRole("button", {
        name: /^edit\s*your post$/i,
      })
    ).not.toBeInTheDocument()

    expect(
      screen.queryByRole("button", {
        name: /^delete\s*your post$/i,
      })
    ).not.toBeInTheDocument()
  })

  it("hides Edit and Delete from guests", () => {
    renderCard({ currentUser: null })

    expect(
      screen.queryByRole("button", {
        name: /^edit\s*your post$/i,
      })
    ).not.toBeInTheDocument()

    expect(
      screen.queryByRole("button", {
        name: /^delete\s*your post$/i,
      })
    ).not.toBeInTheDocument()
  })

  it("redirects guests to login when appreciating a post", async () => {
    const user = userEvent.setup()
    renderCard({ currentUser: null })

    await user.click(
      screen.getByRole("button", {
        name: /^appreciate$/i,
      })
    )

    expect(
      await screen.findByRole("heading", {
        name: "Login destination",
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText("/community")
    ).toBeInTheDocument()

    expect(api.post).not.toHaveBeenCalled()
  })

  it("submits an appreciation with the correct API payload", async () => {
    const user = userEvent.setup()
    renderCard()

    await user.click(
      screen.getByRole("button", {
        name: /^appreciate$/i,
      })
    )

    expect(api.post).toHaveBeenCalledWith(
      "/posts/101/reactions",
      { reaction_type: "like" }
    )

    await waitFor(() => {
      expect(onReactedChange).toHaveBeenCalledWith(
        101,
        true
      )
    })
  })

  it("displays the appreciated state", () => {
    renderCard({ reacted: true })

    expect(
      screen.getByRole("button", {
        name: /^appreciated$/i,
      })
    ).toHaveAttribute("aria-pressed", "true")
  })

  it("removes an existing appreciation", async () => {
    const user = userEvent.setup()
    renderCard({ reacted: true })

    await user.click(
      screen.getByRole("button", {
        name: /^appreciated$/i,
      })
    )

    expect(api.delete).toHaveBeenCalledWith(
      "/posts/101/reactions"
    )

    await waitFor(() => {
      expect(onReactedChange).toHaveBeenCalledWith(
        101,
        false
      )
    })
  })

  it("retrieves the updated post after appreciating", async () => {
    const user = userEvent.setup()
    renderCard()

    await user.click(
      screen.getByRole("button", {
        name: /^appreciate$/i,
      })
    )

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        "/posts/101"
      )

      expect(onPostChange).toHaveBeenCalledWith({
        ...originalPost,
        reaction_count: 4,
      })
    })
  })

  it("disables the appreciation button during a request", async () => {
    api.post.mockReturnValue(new Promise(() => {}))

    const user = userEvent.setup()
    renderCard()

    const button = screen.getByRole("button", {
      name: /^appreciate$/i,
    })

    await user.click(button)

    expect(button).toBeDisabled()

    await user.click(button)

    expect(api.post).toHaveBeenCalledTimes(1)
  })

  it("displays appreciation errors and enables retry", async () => {
    api.post.mockRejectedValue({
      response: {
        status: 500,
        data: {
          detail: "Unable to appreciate post",
        },
      },
    })

    const user = userEvent.setup()
    renderCard()

    const button = screen.getByRole("button", {
      name: /^appreciate$/i,
    })

    await user.click(button)

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Unable to appreciate post")

    expect(button).toBeEnabled()
    expect(onReactedChange).not.toHaveBeenCalled()
    expect(api.get).not.toHaveBeenCalled()
  })

  it("expands and collapses the comment section", async () => {
    const user = userEvent.setup()
    renderCard()

    expect(
      screen.queryByText("Comment section")
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole("button", {
        name: /^comments$/i,
      })
    )

    expect(
      screen.getByText("Comment section")
    ).toBeInTheDocument()

    const hideButton = screen.getByRole("button", {
      name: /hide comments/i,
    })

    expect(hideButton).toHaveAttribute(
      "aria-expanded",
      "true"
    )

    await user.click(hideButton)

    expect(
      screen.queryByText("Comment section")
    ).not.toBeInTheDocument()
  })

  it("increments the comment count when a comment is added", async () => {
    const user = userEvent.setup()
    renderCard()

    await user.click(
      screen.getByRole("button", {
        name: /^comments$/i,
      })
    )

    await user.click(
      screen.getByRole("button", {
        name: /simulate new comment/i,
      })
    )

    expect(onPostChange).toHaveBeenCalledWith({
      ...originalPost,
      comment_count: 3,
    })
  })

  it("opens the editing form and allows cancellation", async () => {
    const user = userEvent.setup()
    renderCard({ currentUser: owner })

    await user.click(
      screen.getByRole("button", {
        name: /^edit\s*your post$/i,
      })
    )

    expect(
      screen.getByLabelText(/post text/i)
    ).toHaveValue("Great ride today!")

    await user.click(
      screen.getByRole("button", {
        name: /^cancel$/i,
      })
    )

    expect(
      screen.queryByLabelText(/post text/i)
    ).not.toBeInTheDocument()

    expect(
      screen.getByText("Great ride today!")
    ).toBeInTheDocument()

    expect(api.put).not.toHaveBeenCalled()
  })

  it("passes saved edits to the parent and closes editing", async () => {
    const user = userEvent.setup()
    renderCard({ currentUser: owner })

    await user.click(
      screen.getByRole("button", {
        name: /^edit\s*your post$/i,
      })
    )

    const field = screen.getByLabelText(/post text/i)

    await user.clear(field)
    await user.type(field, "Updated ride story")

    await user.click(
      screen.getByRole("button", {
        name: /^save$/i,
      })
    )

    await waitFor(() => {
      expect(onPostChange).toHaveBeenCalledWith({
        ...originalPost,
        content: "Updated ride story",
      })

      expect(
        screen.queryByLabelText(/post text/i)
      ).not.toBeInTheDocument()
    })
  })

  it("calls the deletion callback for the post owner", async () => {
    const user = userEvent.setup()
    renderCard({ currentUser: owner })

    await user.click(
      screen.getByRole("button", {
        name: /^delete\s*your post$/i,
      })
    )

    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onDelete).toHaveBeenCalledWith(originalPost)

    expect(api.delete).not.toHaveBeenCalled()
  })
})
