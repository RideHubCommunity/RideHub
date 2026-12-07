import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"

import CommunityPage from "@/views/shared/CommunityPage"
import { api } from "@/api/client"
import { useAuth } from "@/auth/authContext"

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    api: {
      get: vi.fn(),
      delete: vi.fn(),
    },
  }
})

vi.mock("@/auth/authContext", () => ({
  useAuth: vi.fn(),
}))

vi.mock("@/components/community/FeedSidebar", () => ({
  default: () => <div>Feed sidebar</div>,
}))

vi.mock("@/components/community/GroupRides", () => ({
  default: () => <div>Group rides content</div>,
}))

vi.mock("@/components/community/PostComposer", () => ({
  default: ({ onPosted }) => (
    <button
      onClick={() =>
        onPosted({
          id: 999,
          content: "My brand-new post",
        })
      }
    >
      Create test post
    </button>
  ),
}))

vi.mock("@/components/community/PostCard", () => ({
  default: ({
    post,
    reacted,
    onReactedChange,
    onPostChange,
    onDelete,
  }) => (
    <article id={`post-${post.id}`}>
      <p>{post.content}</p>

      <button
        onClick={() =>
          onPostChange({
            ...post,
            content: "Updated test post",
          })
        }
      >
        Update test post
      </button>

      <button onClick={() => onDelete(post)}>
        Delete test post
      </button>

      <button
        aria-pressed={Boolean(reacted)}
        onClick={() =>
          onReactedChange(post.id, !reacted)
        }
      >
        Appreciate test post
      </button>
    </article>
  ),
}))

vi.mock("@/components/common/ConfirmDialog", () => ({
  default: ({
    open,
    title,
    description,
    cancelLabel,
    confirmLabel,
    onOpenChange,
    onConfirm,
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        <p>{description}</p>

        <button onClick={() => onOpenChange(false)}>
          {cancelLabel}
        </button>

        <button onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    ) : null,
}))

const testUser = {
  id: 1,
  role: "rider",
  display_name: "Test Rider",
}

const firstPost = {
  id: 101,
  content: "First community post",
}

const secondPost = {
  id: 102,
  content: "Second community post",
}

const thirdPost = {
  id: 103,
  content: "Third community post",
}

function postResponse(posts, total = posts.length) {
  return {
    data: posts,
    headers: {
      "x-total-count": String(total),
    },
  }
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/community"]}>
      <CommunityPage />
    </MemoryRouter>
  )
}

describe("CommunityPage", () => {
  beforeEach(() => {
    vi.resetAllMocks()

    useAuth.mockReturnValue({
      user: testUser,
    })

    api.get.mockResolvedValue(
      postResponse([firstPost, secondPost])
    )

    api.delete.mockResolvedValue({
      data: {},
    })
  })

  it("displays the community feed heading", async () => {
    renderPage()

    expect(
      screen.getByRole("heading", {
        name: /the feed/i,
      })
    ).toBeInTheDocument()

    await screen.findByText(firstPost.content)
  })

  it("displays a loading message while retrieving posts", () => {
    api.get.mockReturnValue(new Promise(() => {}))

    renderPage()

    expect(
      screen.getByText(/loading the feed/i)
    ).toBeInTheDocument()
  })

  it("requests the newest posts on initial load", async () => {
    renderPage()

    await screen.findByText(firstPost.content)

    expect(api.get).toHaveBeenCalledWith(
      "/posts",
      {
        params: {
          sort: "newest",
          page: 1,
          limit: 5,
        },
      }
    )
  })

  it("displays posts returned by the API", async () => {
    renderPage()

    expect(
      await screen.findByText(firstPost.content)
    ).toBeInTheDocument()

    expect(
      screen.getByText(secondPost.content)
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(2)
  })

  it("shows the post composer for authenticated users", async () => {
    renderPage()

    expect(
      screen.getByRole("button", {
        name: "Create test post",
      })
    ).toBeInTheDocument()

    await screen.findByText(firstPost.content)
  })

  it("shows login and registration links to guests", async () => {
    useAuth.mockReturnValue({ user: null })

    renderPage()

    expect(
      screen.getByRole("link", {
        name: /^log in$/i,
      })
    ).toHaveAttribute("href", "/login")

    expect(
      screen.getByRole("link", {
        name: /^join ridehub$/i,
      })
    ).toHaveAttribute("href", "/register")

    expect(
      screen.queryByRole("button", {
        name: "Create test post",
      })
    ).not.toBeInTheDocument()

    await screen.findByText(firstPost.content)
  })

  it("displays an empty feed message for authenticated users", async () => {
    api.get.mockResolvedValue(postResponse([]))

    renderPage()

    expect(
      await screen.findByText(
        /be the first to share something/i
      )
    ).toBeInTheDocument()
  })

  it("displays an empty feed message for guests", async () => {
    useAuth.mockReturnValue({ user: null })

    api.get.mockResolvedValue(postResponse([]))

    renderPage()

    expect(
      await screen.findByText(/no posts yet/i)
    ).toBeInTheDocument()

    expect(
      screen.queryByText(
        /be the first to share something/i
      )
    ).not.toBeInTheDocument()
  })

  it("displays API errors when the feed cannot load", async () => {
    api.get.mockRejectedValue({
      response: {
        status: 500,
        data: {
          detail: "Unable to load community feed",
        },
      },
    })

    renderPage()

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Unable to load community feed"
    )

    expect(
      screen.getByRole("button", {
        name: /try again/i,
      })
    ).toBeInTheDocument()
  })

  it("allows the user to retry a failed feed request", async () => {
    api.get
      .mockRejectedValueOnce({
        response: {
          status: 500,
          data: {
            detail: "Temporary feed error",
          },
        },
      })
      .mockResolvedValueOnce(
        postResponse([firstPost])
      )

    const user = userEvent.setup()

    renderPage()

    await screen.findByRole("alert")

    await user.click(
      screen.getByRole("button", {
        name: /try again/i,
      })
    )

    expect(
      await screen.findByText(firstPost.content)
    ).toBeInTheDocument()

    expect(api.get).toHaveBeenCalledTimes(2)

    expect(
      screen.queryByRole("alert")
    ).not.toBeInTheDocument()
  })

  it("switches from Latest to Popular sorting", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    api.get.mockResolvedValue(
      postResponse([thirdPost])
    )

    await user.click(
      screen.getByRole("button", {
        name: /^popular$/i,
      })
    )

    expect(
      await screen.findByText(thirdPost.content)
    ).toBeInTheDocument()

    expect(api.get).toHaveBeenLastCalledWith(
      "/posts",
      {
        params: {
          sort: "popular",
          page: 1,
          limit: 5,
        },
      }
    )

    expect(
      screen.getByRole("button", {
        name: /^popular$/i,
      })
    ).toHaveAttribute("aria-pressed", "true")

    expect(
      screen.queryByText(firstPost.content)
    ).not.toBeInTheDocument()
  })

  it("switches to Group Rides without requesting another post page", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    await user.click(
      screen.getByRole("button", {
        name: /^group rides$/i,
      })
    )

    expect(
      screen.getByText("Group rides content")
    ).toBeInTheDocument()

    expect(
      screen.queryByText(firstPost.content)
    ).not.toBeInTheDocument()

    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it("loads and appends the next page of posts", async () => {
    api.get
      .mockResolvedValueOnce(
        postResponse([firstPost, secondPost], 3)
      )
      .mockResolvedValueOnce(
        postResponse([thirdPost], 3)
      )

    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    await user.click(
      screen.getByRole("button", {
        name: /load more stories/i,
      })
    )

    expect(
      await screen.findByText(thirdPost.content)
    ).toBeInTheDocument()

    expect(api.get).toHaveBeenLastCalledWith(
      "/posts",
      {
        params: {
          sort: "newest",
          page: 2,
          limit: 5,
        },
      }
    )

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(3)

    expect(
      screen.queryByRole("button", {
        name: /load more stories/i,
      })
    ).not.toBeInTheDocument()
  })

  it("prevents duplicate posts when loading another page", async () => {
    api.get
      .mockResolvedValueOnce(
        postResponse([firstPost, secondPost], 3)
      )
      .mockResolvedValueOnce(
        postResponse([secondPost, thirdPost], 3)
      )

    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    await user.click(
      screen.getByRole("button", {
        name: /load more stories/i,
      })
    )

    await screen.findByText(thirdPost.content)

    expect(
      screen.getAllByText(secondPost.content)
    ).toHaveLength(1)

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(3)
  })

  it("preserves existing posts when loading more fails", async () => {
    api.get
      .mockResolvedValueOnce(
        postResponse([firstPost, secondPost], 3)
      )
      .mockRejectedValueOnce({
        response: {
          status: 500,
          data: {
            detail: "Unable to load more posts",
          },
        },
      })

    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    await user.click(
      screen.getByRole("button", {
        name: /load more stories/i,
      })
    )

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Unable to load more posts")

    expect(
      screen.getByText(firstPost.content)
    ).toBeInTheDocument()

    expect(
      screen.getByText(secondPost.content)
    ).toBeInTheDocument()

    expect(
      screen.getByRole("button", {
        name: /load more stories/i,
      })
    ).toBeEnabled()
  })

  it("inserts a newly created post at the top of Latest", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    await user.click(
      screen.getByRole("button", {
        name: "Create test post",
      })
    )

    const posts = screen.getAllByRole("article")

    expect(posts).toHaveLength(3)

    expect(posts[0]).toHaveTextContent(
      "My brand-new post"
    )

    expect(
      screen.getByText("Your post is live.")
    ).toBeInTheDocument()
  })

  it("updates an existing post in the feed", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    const post = screen.getAllByRole("article")[0]

    await user.click(
      within(post).getByRole("button", {
        name: "Update test post",
      })
    )

    expect(
      screen.getByText("Updated test post")
    ).toBeInTheDocument()

    expect(
      screen.queryByText(firstPost.content)
    ).not.toBeInTheDocument()

    expect(
      screen.getByText(secondPost.content)
    ).toBeInTheDocument()
  })

  it("tracks appreciation state independently for each post", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    const buttons = screen.getAllByRole("button", {
      name: "Appreciate test post",
    })

    await user.click(buttons[0])

    expect(buttons[0]).toHaveAttribute(
      "aria-pressed",
      "true"
    )

    expect(buttons[1]).toHaveAttribute(
      "aria-pressed",
      "false"
    )

    await user.click(buttons[0])

    expect(buttons[0]).toHaveAttribute(
      "aria-pressed",
      "false"
    )
  })

  it("allows the user to cancel post deletion", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    const post = screen.getAllByRole("article")[0]

    await user.click(
      within(post).getByRole("button", {
        name: "Delete test post",
      })
    )

    const dialog = screen.getByRole("dialog")

    expect(dialog).toHaveTextContent(
      "Delete your post?"
    )

    expect(api.delete).not.toHaveBeenCalled()

    await user.click(
      within(dialog).getByRole("button", {
        name: /^keep it$/i,
      })
    )

    expect(
      screen.queryByRole("dialog")
    ).not.toBeInTheDocument()

    expect(
      screen.getByText(firstPost.content)
    ).toBeInTheDocument()

    expect(api.delete).not.toHaveBeenCalled()
  })

  it("deletes a confirmed post and updates the feed", async () => {
    const user = userEvent.setup()

    renderPage()

    await screen.findByText(firstPost.content)

    const post = screen.getAllByRole("article")[0]

    await user.click(
      within(post).getByRole("button", {
        name: "Delete test post",
      })
    )

    const dialog = screen.getByRole("dialog")

    await user.click(
      within(dialog).getByRole("button", {
        name: /^delete post$/i,
      })
    )

    expect(api.delete).toHaveBeenCalledWith(
      "/posts/101"
    )

    await waitFor(() => {
      expect(
        screen.queryByText(firstPost.content)
      ).not.toBeInTheDocument()

      expect(
        screen.queryByRole("dialog")
      ).not.toBeInTheDocument()
    })

    expect(
      screen.getByText(secondPost.content)
    ).toBeInTheDocument()

    expect(
      screen.getByText("Your post was deleted.")
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(1)
  })
})
