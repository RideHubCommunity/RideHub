import { ImageOff, UserRound } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { api, getErrorMessage } from "@/api/client"
import { fetchAllPages } from "@/api/fetchAllPages"
import { useAuth } from "@/auth/authContext"
import ConfirmDialog from "@/components/common/ConfirmDialog"
import RemotePhoto from "@/components/common/RemotePhoto"
import PostCard from "@/components/community/PostCard"
import MotorcyclePhoto from "@/components/garage/MotorcyclePhoto"
import { Button } from "@/components/ui/button"
import { bikeName } from "@/lib/appointments"
import { localDateKey } from "@/lib/datetime"
import { formatDate, formatKm, formatMoney } from "@/lib/format"

const sectionTitleClass = "text-2xl font-semibold uppercase italic tracking-tight"
const POSTS_SHOWN = 3

// The backend can't list one person's posts, so the whole feed is loaded and filtered here
async function loadProfile(userId) {
    const [account, rider, motorcycles, rides, posts, listings] = await Promise.all([
        api.get("/users/me"),
        api.get("/riders/me"),
        api.get("/motorcycles"),
        fetchAllPages("/ride-logs"),
        fetchAllPages("/posts"),
        fetchAllPages("/marketplace", { seller: "me" }),
    ])

    return {
        account: account.data,
        rider: rider.data,
        motorcycles: motorcycles.data,
        rides,
        posts: posts.filter((post) => post.user_id === userId),
        listings: listings.filter((listing) => listing.status === "active"),
    }
}

// The label comes first for screen readers; flex-col-reverse shows the number on top.
function Stat({ value, label }) {
    return (
        <div className="flex flex-col-reverse bg-[#090909] px-5 py-4">
            <dt className="text-xs text-[#8a8a8a]">{label}</dt>
            <dd className="text-2xl font-semibold">{value}</dd>
        </div>
    )
}

function Detail({ label, children }) {
    return (
        <div className="flex justify-between gap-4 border-b border-white/10 py-2.5 text-sm">
            <dt className="text-[#8a8a8a]">{label}</dt>
            <dd className="text-right">{children}</dd>
        </div>
    )
}

export default function ProfilePage() {
    const { user } = useAuth()
    const [state, setState] = useState({ status: "loading" })
    const [reloadKey, setReloadKey] = useState(0)

    const [showAllPosts, setShowAllPosts] = useState(false)

    // The same post cards as the Community feed: { postId: true/false } once this user appreciates or un-appreciates one.
    const [reactions, setReactions] = useState({})

    // The post being deleted. Closing keeps it, so the dialog text doesn't change while it fades out.
    const [deleting, setDeleting] = useState({ open: false })

    useEffect(() => {
        let cancelled = false

        loadProfile(user.id)
            .then((data) => {
                if (!cancelled) setState({ status: "ready", ...data })
            })
            .catch((error) => {
                if (!cancelled) setState({ status: "error", message: getErrorMessage(error) })
            })

        return () => {
            cancelled = true
        }
    }, [user.id, reloadKey])

    
    function setReacted(postId, value) {
        setReactions((current) => ({ ...current, [postId]: value }))
    }

    function updatePost(updated) {
        setState((current) => ({
            ...current,
            posts: current.posts.map((post) => (post.id === updated.id ? updated : post)),
        }))
    }

    async function deletePost() {
        const { post } = deleting
        await api.delete(`/posts/${post.id}`)

        setState((current) => ({ ...current, posts: current.posts.filter((item) => item.id !== post.id) }))
        setDeleting((current) => ({ ...current, open: false }))
    }

    if (state.status === "loading") {
        return (
            <p role="status" className="text-[#a1a1a1]">
                Loading your profile…
            </p>
        )
    }

    if (state.status === "error") {
        return (
            <div role="alert" className="border border-[#a5444c]/40 bg-[#a5444c]/10 p-6">
                <p>{state.message}</p>
                <Button
                    onClick={() => {
                        setState({ status: "loading" })
                        setReloadKey((key) => key + 1)
                    }}
                    variant="outline"
                    className="mt-4 rounded-none"
                >
                    Try again
                </Button>
            </div>
        )
    }

    const { account, rider, motorcycles, rides, posts, listings } = state
    const totalKm = rides.reduce((total, ride) => total + Number(ride.distance), 0)
    const eyebrow = [rider.location, rider.riding_experience && `${rider.riding_experience} riding`]
        .filter(Boolean)
        .join(" · ")

    return (
        <div className="grid grid-cols-1 gap-8">
            <div>
                {/* There's no cover photo in the backend, so the first motorcycle's photo stands in. */}
                <div className="aspect-[4/1] min-h-32 overflow-hidden bg-gradient-to-r from-[#1a1a1a] to-[#2a1517]">
                    {motorcycles[0] && <MotorcyclePhoto motorcycle={motorcycles[0]} decorative className="size-full" />}
                </div>

                {/* Only the photo overlaps the cover; the name sits below it, with some room. */}
                <div className="flex flex-wrap items-start gap-x-6 gap-y-4 px-2 sm:px-6">
                    <div className="-mt-14 size-28 shrink-0 overflow-hidden rounded-full border-4 border-[#090909] bg-[#1a1a1a]">
                        <RemotePhoto src={rider.profile_picture} alt="" Fallback={UserRound} className="size-full" />
                    </div>
                    <div className="min-w-0 flex-1 pt-5">
                        {eyebrow && (
                            <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#a1a1a1]">{eyebrow}</p>
                        )}
                        <h1 className="mt-1 text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
                            {rider.display_name}
                        </h1>
                    </div>
                    <Button
                        asChild
                        variant="outline"
                        className="mt-5 h-11 rounded-none border-white/20 bg-transparent px-5 hover:bg-white/10 hover:text-white"
                    >
                        <Link to="/settings">Edit Profile</Link>
                    </Button>
                </div>
            </div>

            {rider.bio && <p className="max-w-2xl whitespace-pre-line px-2 text-[#b8b7b2] sm:px-6">{rider.bio}</p>}

            <dl className="grid grid-cols-2 gap-px border border-white/10 bg-white/10 sm:grid-cols-4">
                <Stat value={posts.length} label={posts.length === 1 ? "post" : "posts"} />
                <Stat value={motorcycles.length} label={motorcycles.length === 1 ? "motorcycle" : "motorcycles"} />
                <Stat value={rides.length} label={rides.length === 1 ? "ride logged" : "rides logged"} />
                <Stat value={formatKm(totalKm)} label="ridden" />
            </dl>

            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="grid grid-cols-1 gap-10">
                    <section aria-labelledby="profile-bikes-title" className="grid grid-cols-1 gap-4">
                        <h2 id="profile-bikes-title" className={sectionTitleClass}>
                            Personal motorcycles
                        </h2>
                        {motorcycles.length === 0 ? (
                            <p className="text-sm text-[#8a8a8a]">No motorcycles yet.</p>
                        ) : (
                            <ul className="grid grid-cols-1 gap-3">
                                {motorcycles.map((bike) => (
                                    <li key={bike.id}>
                                        <Link
                                            to={`/rider/garage/${bike.id}`}
                                            className="grid border border-white/10 bg-[#111111] hover:border-white/25 sm:grid-cols-[14rem_1fr]"
                                        >
                                            <div className="aspect-[16/9] bg-black sm:aspect-auto sm:min-h-32">
                                                <MotorcyclePhoto motorcycle={bike} decorative className="size-full" />
                                            </div>
                                            <div className="grid content-center gap-1 p-5">
                                                <p className="text-xl font-semibold">{bikeName(bike)}</p>
                                                <p className="text-sm text-[#a1a1a1]">{formatKm(bike.mileage)}</p>
                                            </div>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section aria-labelledby="profile-posts-title" className="grid grid-cols-1 gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <h2 id="profile-posts-title" className={sectionTitleClass}>
                                Recent posts
                            </h2>
                            <Link to="/community" className="text-sm text-[#a1a1a1] hover:text-[#e8e5dc] hover:underline">
                                Open the feed
                            </Link>
                        </div>
                        {posts.length === 0 ? (
                            <p className="text-sm text-[#8a8a8a]">No posts yet.</p>
                        ) : (
                            <>
                                {/* The newest few first; the rest stay hidden until asked for. */}
                                {(showAllPosts ? posts : posts.slice(0, POSTS_SHOWN)).map((post) => (
                                    <PostCard
                                        key={post.id}
                                        post={post}
                                        currentUser={user}
                                        reacted={reactions[post.id]}
                                        onReactedChange={setReacted}
                                        onPostChange={updatePost}
                                        onDelete={(item) => setDeleting({ open: true, post: item })}
                                    />
                                ))}
                                {!showAllPosts && posts.length > POSTS_SHOWN && (
                                    <Button
                                        variant="outline"
                                        onClick={() => setShowAllPosts(true)}
                                        className="h-12 rounded-none border-white/20 bg-transparent hover:bg-white/10 hover:text-white"
                                    >
                                        Show all {posts.length} posts
                                    </Button>
                                )}
                            </>
                        )}
                    </section>
                </div>

                <div className="grid grid-cols-1 gap-10">
                    <section aria-labelledby="profile-details-title" className="grid grid-cols-1 gap-3">
                        <h2 id="profile-details-title" className={sectionTitleClass}>
                            Rider details
                        </h2>
                        <dl>
                            <Detail label="Member since">{formatDate(localDateKey(account.created_at))}</Detail>
                            {rider.riding_experience && <Detail label="Experience">{rider.riding_experience}</Detail>}
                            {rider.location && <Detail label="Location">{rider.location}</Detail>}
                            <Detail label="Distance logged">{formatKm(totalKm)}</Detail>
                        </dl>
                    </section>

                    <section aria-labelledby="profile-market-title" className="grid grid-cols-1 gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <h2 id="profile-market-title" className={sectionTitleClass}>
                                Marketplace
                            </h2>
                            <Link to="/my-listings" className="text-sm text-[#a1a1a1] hover:text-[#e8e5dc] hover:underline">
                                My listings
                            </Link>
                        </div>
                        {listings.length === 0 ? (
                            <p className="text-sm text-[#8a8a8a]">Nothing for sale right now.</p>
                        ) : (
                            <ul className="grid grid-cols-1 gap-3">
                                {listings.slice(0, 3).map((listing) => (
                                    <li key={listing.id} className="flex items-center gap-3">
                                        <div className="h-14 w-20 shrink-0 bg-black">
                                            <RemotePhoto src={listing.photo_url} alt="" Fallback={ImageOff} className="size-full" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold">{listing.title}</p>
                                            <p className="text-xs text-[#8a8a8a]">{formatMoney(listing.price)}</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            </div>
            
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