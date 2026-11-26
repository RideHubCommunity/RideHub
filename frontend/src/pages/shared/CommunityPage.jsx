import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { useAuth } from "@/auth/authContext"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import FeedSidebar from "@/components/community/FeedSidebar"
import GroupRides from "@/components/community/GroupRides"
import PostCard from "@/components/community/PostCard"
import PostComposer from "@/components/community/PostComposer"
import { Button } from "@/components/ui/button"

const POSTS_PER_PAGE = 5

// The two orders the backend can sort posts in, plus the group rides.
const TABS = [
    { value: "newest", label: "Latest" },
    { value: "popular", label: "Popular" },
    { value: "rides", label: "Group Rides" },
]

const todayFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" })

async function fetchPostPage(sort, page) {
    const response = await api.get("/posts", { params: { sort, page, limit: POSTS_PER_PAGE } })
    return {
        posts: response.data,
        total: Number(response.headers["x-total-count"] ?? response.data.length),
    }
}

export default function CommunityPage() {
    const { user } = useAuth()
    const [sort, setSort] = useState("newest")
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)
    const [loadingMore, setLoadingMore] = useState(false)
    const [moreError, setMoreError] = useState("")
    const [notice, setNotice] = useState("")

    // { postId: true/false } for posts this user appreciated or un-appreciated in this visit.
    const [reactions, setReactions] = useState({})

    // The post being deleted. Closing keeps it, so the dialog text doesn't change while it fades out.
    const [deleting, setDeleting] = useState({ open: false })

    
    // The ride or post picked in the sidebar: { kind: "ride" | "post", id }.
    // Each click makes a new object, so picking the same one again scrolls to it again.
    const [target, setTarget] = useState(null)

    useEffect(() => {
        // The Group Rides tab loads its own list.
        if (sort === "rides") return

        let cancelled = false

        fetchPostPage(sort, 1)
            .then(({ posts, total }) => {
                if (!cancelled) setState({ status: "ready", posts, total, page: 1 })
            })
            .catch((error) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [sort, reloadKey])

    
    // Scroll to the post picked in the sidebar, once the Popular list is on screen.
    useEffect(() => {
        if (target?.kind !== "post" || sort !== "popular" || state.status !== "ready") return
        document.getElementById(`post-${target.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
    }, [target, sort, state.status])

    function reload() {
        setState({ status: "loading" })
        setMoreError("")
        setReloadKey((key) => key + 1)
    }

    function changeSort(next) {
        if (next === sort) return
        setState({ status: "loading" })
        setMoreError("")
        setSort(next)
    }

    // The sidebar shows the most popular posts and the next rides, so open the tab that has them.
    function showFromSidebar(kind, id) {
        setTarget({ kind, id })
        changeSort(kind === "post" ? "popular" : "rides")
    }

    // Picking a tab yourself drops the sidebar's highlight.
    function pickTab(value) {
        setTarget(null)
        changeSort(value)
    }

    async function loadMore() {
        setLoadingMore(true)
        setMoreError("")

        try {
            const nextPage = state.page + 1
            const { posts, total } = await fetchPostPage(sort, nextPage)
            setState((current) => {
                // New posts since the first page shift everything down, so skip any we already show.
                const shown = new Set(current.posts.map((post) => post.id))
                return {
                    ...current,
                    posts: [...current.posts, ...posts.filter((post) => !shown.has(post.id))],
                    total,
                    page: nextPage,
                }
            })
        } catch (error) {
            setMoreError(getErrorMessage(error))
        } finally {
            setLoadingMore(false)
        }
    }

    function handlePosted(post) {
        setNotice("Your post is live.")
        if (sort !== "newest") {
            // A brand-new post belongs at the top of Latest.
            changeSort("newest")
            return
        }
        setState((current) => ({ ...current, posts: [post, ...current.posts], total: current.total + 1 }))
    }

    function updatePost(updated) {
        setState((current) => ({
            ...current,
            posts: current.posts.map((post) => (post.id === updated.id ? updated : post)),
        }))
    }

    function setReacted(postId, value) {
        setReactions((current) => ({ ...current, [postId]: value }))
    }

    async function deletePost() {
        const { post } = deleting
        await api.delete(`/posts/${post.id}`)

        setState((current) => ({
            ...current,
            posts: current.posts.filter((item) => item.id !== post.id),
            total: current.total - 1,
        }))
        setDeleting((current) => ({ ...current, open: false }))
        setNotice("Your post was deleted.")
    }

    let feed
    if (state.status === "loading") {
        feed = (
            <p role="status" className="text-[#a1a1a1]">
                Loading the feed…
            </p>
        )
    } else if (state.status === "error") {
        feed = (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button onClick={reload} variant="outline" className="mt-4 rounded-none">
                    Try again
                </Button>
            </div>
        )
    } else if (state.posts.length === 0) {
        feed = (
            <p className="border border-white/10 bg-[#111111] p-6 text-sm text-[#b8b7b2]">
                No posts yet. {user ? "Be the first to share something!" : ""}
            </p>
        )
    } else {
        feed = (
            <div className="grid gap-5">
                {state.posts.map((post) => (
                    <PostCard
                        key={post.id}
                        post={post}
                        currentUser={user}
                        reacted={reactions[post.id]}
                        onReactedChange={setReacted}
                        onPostChange={updatePost}
                        onDelete={(item) => setDeleting({ open: true, post: item })}
                        highlighted={target?.kind === "post" && target.id === post.id}
                    />
                ))}

                {moreError && (
                    <p role="alert" className="text-sm text-[#e0787f]">
                        {moreError}
                    </p>
                )}
                {state.posts.length < state.total && (
                    <Button
                        variant="outline"
                        onClick={loadMore}
                        disabled={loadingMore}
                        className="h-12 rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"
                    >
                        {loadingMore ? "Loading…" : "Load more stories"}
                    </Button>
                )}
            </div>
        )
    }

    return (
        <div className="mx-auto grid w-full max-w-6xl items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="grid gap-6">
                <div className="text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">
                        Your community
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                        The Feed
                    </h1>
                </div>

                {user ? (
                    <PostComposer onPosted={handlePosted} />
                ) : (
                    <div className="flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-[#111111] p-5">
                        <p className="text-sm text-[#b8b7b2]">Join RideHub to post, appreciate and comment.</p>
                        <div className="flex gap-2">
                            <Button
                                asChild
                                variant="outline"
                                className="h-10 rounded-none border-white/20 bg-transparent px-4 hover:bg-white/10 hover:text-white"
                            >
                                <Link to="/login" state={{ from: "/community" }}>
                                    Log in
                                </Link>
                            </Button>
                            <Button asChild className="h-10 rounded-none bg-[#842830] px-4 text-white hover:bg-[#9b303a]">
                                <Link to="/register">Join RideHub</Link>
                            </Button>
                        </div>
                    </div>
                )}

                <p role="status" className="text-sm text-[#b8b7b2] empty:hidden">
                    {notice}
                </p>

                {/* The tabs on the left, today's date on the right, on one shared line, like the Figma. */}
                <div className="flex flex-wrap items-end justify-between gap-x-4 border-b border-white/10">
                    <div role="group" aria-label="What to show" className="flex gap-1">
                        {TABS.map((tab) => (
                            <button
                                key={tab.value}
                                type="button"
                                aria-pressed={sort === tab.value}
                                onClick={() => pickTab(tab.value)}
                                className={`-mb-px border-b-2 px-4 py-3 text-sm font-semibold ${
                                    sort === tab.value
                                        ? "border-[#a5444c] text-[#e8e5dc]"
                                        : "border-transparent text-[#8a8a8a] hover:text-[#e8e5dc]"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <p className="pb-3 text-sm text-[#8a8a8a]">{todayFormat.format(new Date())}</p>
                </div>

                {sort === "rides" ? (
                    <GroupRides currentUser={user} target={target?.kind === "ride" ? target : null} />
                ) : (
                    feed
                )}
            </div>

            <aside aria-label="More from RideHub">
                <FeedSidebar
                    onShowRide={(id) => showFromSidebar("ride", id)}
                    onShowPost={(id) => showFromSidebar("post", id)}
                />
            </aside>

            <ConfirmDialog
                open={deleting.open}
                onOpenChange={(open) => {
                    if (!open) setDeleting((current) => ({ ...current, open: false }))
                }}
                title="Delete your post?"
                description="The post, its comments and its appreciations are removed. This can't be undone."
                cancelLabel="Keep it"
                confirmLabel="Delete post"
                busyLabel="Deleting…"
                onConfirm={deletePost}
            />
        </div>
    )
}