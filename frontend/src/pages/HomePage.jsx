import { Bike, Check, Compass, Heart, Map, MessageCircle, Wrench } from "lucide-react"
import { useState } from "react"
import { Link } from "react-router-dom"

import ctaImage from "@/assets/landing/cta-curve.webp"
import communityImage from "@/assets/landing/community-rider.webp"
import heroImage from "@/assets/landing/hero-road.webp"
import workshopImage from "@/assets/landing/workshop-bike.webp"
import { homePathFor, useAuth } from "@/auth/authContext"
import { Button } from "@/components/ui/button"

const eyebrowClass = "text-[11px] font-semibold uppercase tracking-[0.25em]"
const redButtonClass = "h-12 rounded-none bg-[#842830] px-7 text-white hover:bg-[#9b303a]"
const outlineButtonClass =
    "h-12 rounded-none border-white/25 bg-transparent px-7 text-[#e8e5dc] hover:bg-white/10 hover:text-white"

// The three parts of RideHub. Member links send visitors to log in first, then back here.
const PILLARS = [
    {
        number: "01",
        title: "Ride",
        Icon: Map,
        text: "Record the roads worth remembering. Keep a private journal of every ride and the bike you took.",
        link: { to: "/rider/journal/new", label: "Log your first ride" },
    },
    {
        number: "02",
        title: "Maintain",
        Icon: Wrench,
        text: "Your garage, service history and reminders, organized around each motorcycle, plus mechanics you can book.",
        link: { to: "/rider/garage", label: "Build your garage" },
    },
    {
        number: "03",
        title: "Connect",
        Icon: Compass,
        text: "Trade hard-won knowledge, find people to ride with, and give good parts a second life.",
        link: { to: "/community", label: "Meet the community" },
    },
]

// "Two sides of the same road": what RideHub does for each kind of account.
const AUDIENCES = {
    riders: {
        label: "For Riders",
        intro: "Everything that matters to your motorcycling life, in one place.",
        points: [
            "Keep every motorcycle and service record in one garage",
            "Find trusted mechanics and book their open times",
            "Share rides, stories, knowledge and parts",
        ],
        cta: "Create a rider profile",
    },
    mechanics: {
        label: "For Mechanics",
        intro: "The workshop side of RideHub, built around real bookings.",
        points: [
            "Accept or decline booking requests and plan your week",
            "Publish your services, prices and open times",
            "Finish a job and it lands in the rider's service history",
        ],
        cta: "Register your workshop",
    },
}

function Hero({ primaryLink }) {
    return (
        <section className="relative isolate flex min-h-[85vh] items-center overflow-hidden">
            <img
                src={heroImage}
                alt=""
                fetchPriority="high"
                className="absolute inset-0 -z-10 size-full object-cover object-[70%_center]"
            />
            {/* Darkens the photo on the left, where the text sits, and towards the bottom. */}
            <div
                aria-hidden="true"
                className="absolute inset-0 -z-10 bg-gradient-to-r from-[#090909] via-[#090909]/80 to-[#090909]/20"
            />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-[#090909]" />

            <div className="mx-auto w-full max-w-[1440px] px-5 py-24 lg:px-8">
                <p className={`${eyebrowClass} flex items-center gap-3 text-[#a1a1a1]`}>
                    <span aria-hidden="true" className="h-px w-10 bg-[#a5444c]" />
                    Built for the whole ride
                </p>
                <h1 className="mt-6 max-w-4xl text-5xl font-semibold uppercase italic leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
                    For the people who ride
                    <span className="block text-[#929595]">and the people who keep them moving.</span>
                </h1>
                <p className="mt-8 max-w-xl text-lg leading-relaxed text-[#b8b7b2]">
                    RideHub brings riders, mechanics, motorcycles, rides, maintenance and parts together in one
                    connected platform.
                </p>
                <div className="mt-10 flex flex-wrap gap-4">
                    <Button asChild className={redButtonClass}>
                        <Link to={primaryLink.to}>{primaryLink.label}</Link>
                    </Button>
                    <Button asChild variant="outline" className={outlineButtonClass}>
                        <Link to="/community">Explore RideHub</Link>
                    </Button>
                </div>
            </div>
        </section>
    )
}

function Pillars() {
    return (
        <section aria-labelledby="pillars-title" className="mx-auto max-w-[1440px] px-5 pb-24 lg:px-8">
            <h2 id="pillars-title" className="sr-only">
                What you can do on RideHub
            </h2>
            <ul className="grid gap-px border border-white/10 bg-white/10 md:grid-cols-3">
                {PILLARS.map(({ number, title, Icon, text, link }) => (
                    <li key={number} className="flex flex-col gap-6 bg-[#111111] p-8 transition-colors hover:bg-[#161616]">
                        <div className="flex items-start justify-between">
                            <span aria-hidden="true" className="grid size-11 place-items-center border border-white/15">
                                <Icon className="size-5" />
                            </span>
                            <span aria-hidden="true" className="text-3xl font-light text-[#6f6f6f]">
                                {number}
                            </span>
                        </div>
                        <h3 className="text-3xl font-semibold uppercase italic tracking-tight">{title}</h3>
                        <p className="flex-1 text-sm leading-relaxed text-[#a1a1a1]">{text}</p>
                        <Link
                            to={link.to}
                            className={`${eyebrowClass} self-start text-[#e8e5dc] underline-offset-4 hover:underline`}
                        >
                            {link.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    )
}

// A picture of what a Community post looks like. It's an example, not a real member's post, so it says so in its caption and screen readers skip the made-up parts.
function FeedPreview() {
    return (
        <figure className="mx-auto grid w-full max-w-xl gap-3 lg:max-w-none">
            <div aria-hidden="true" className="border border-white/10 bg-[#111111] p-4 shadow-2xl shadow-black/60">
                <div className="flex items-center gap-3 border border-white/10 bg-[#0b0b0b] p-3">
                    <span className="grid size-9 place-items-center rounded-full bg-white/10 text-xs font-semibold">
                        <Bike className="size-4" />
                    </span>
                    <span className="flex-1 text-sm text-[#6f6f6f]">Got a road, a question, or a story?</span>
                    <span className="bg-[#e8e5dc] px-4 py-2 text-xs font-semibold text-[#111111]">Post</span>
                </div>

                <div className="mt-4 border border-white/10 bg-[#141414]">
                    <div className="flex items-center gap-3 p-4">
                        <span className="grid size-10 place-items-center rounded-full bg-white/10 text-xs font-semibold">
                            YOU
                        </span>
                        <div>
                            <p className="text-sm font-semibold">Your ride, shared</p>
                            <p className="text-xs text-[#8a8a8a]">Rider · just now</p>
                        </div>
                    </div>
                    <p className="px-4 pb-4 text-sm text-[#b8b7b2]">
                        Took the long way home. Sunrise on the coast, no traffic, and nowhere to be.
                    </p>
                    <img src={communityImage} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />
                    <div className="flex gap-6 p-4 text-xs text-[#8a8a8a]">
                        <span className="flex items-center gap-1.5">
                            <Heart className="size-4" /> Appreciate
                        </span>
                        <span className="flex items-center gap-1.5">
                            <MessageCircle className="size-4" /> Comments
                        </span>
                    </div>
                </div>
            </div>
            <figcaption className="text-xs text-[#6f6f6f]">An example of a post in the Community feed.</figcaption>
        </figure>
    )
}

function CommunitySection() {
    return (
        <section aria-labelledby="community-title" className="border-y border-white/10 bg-[#0e0e0e]">
            <div className="mx-auto grid max-w-[1440px] items-center gap-16 px-5 py-24 lg:grid-cols-2 lg:px-8">
                {/* Centered while the preview sits below it (phones, tablets); left-aligned beside it on wide screens. */}
                <div className="mx-auto max-w-xl text-center lg:mx-0 lg:max-w-none lg:text-left">
                    <p className={`${eyebrowClass} text-[#a1a1a1]`}>Built around the people who ride</p>
                    <h2
                        id="community-title"
                        className="mt-4 text-4xl font-semibold uppercase italic leading-none tracking-tight sm:text-5xl"
                    >
                        Your people.
                        <span className="block text-[#929595]">Your next road.</span>
                    </h2>
                    <p className="mx-auto mt-6 max-w-md text-[#b8b7b2] lg:mx-0">
                        Find the riders who know the roads you love, the mechanics who understand your bike, and the
                        conversations worth joining.
                    </p>

                    <ol className="mx-auto mt-10 grid max-w-md divide-y divide-white/10 border-y border-white/10 text-left lg:mx-0">
                        <li className="flex gap-5 py-5">
                            <span aria-hidden="true" className="text-sm text-[#e0787f]">
                                01
                            </span>
                            <div>
                                <h3 className="font-semibold">Stories from the road</h3>
                                <p className="mt-1 text-sm text-[#a1a1a1]">
                                    Share a morning ride, ask a practical question, or pass along something you learned
                                    the hard way.
                                </p>
                            </div>
                        </li>
                        <li className="flex gap-5 py-5">
                            <span aria-hidden="true" className="text-sm text-[#e0787f]">
                                02
                            </span>
                            <div>
                                <h3 className="font-semibold">Local knowledge</h3>
                                <p className="mt-1 text-sm text-[#a1a1a1]">
                                    Discover group rides, reviewed workshops, and parts being sold by people nearby.
                                </p>
                            </div>
                        </li>
                    </ol>

                    <Button asChild variant="outline" className={`mt-10 ${outlineButtonClass}`}>
                        <Link to="/community">Explore the community</Link>
                    </Button>
                </div>

                <FeedPreview />
            </div>
        </section>
    )
}

function AudienceSection() {
    const [audience, setAudience] = useState("riders")
    const content = AUDIENCES[audience]

    return (
        <section aria-labelledby="audience-title" className="bg-[#e8e5dc] text-[#111111]">
            <div className="mx-auto grid max-w-[1440px] items-center gap-16 px-5 py-24 lg:grid-cols-2 lg:px-8">
                <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
                    <img
                        src={workshopImage}
                        alt="A motorcycle on a lift in a workshop"
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="absolute bottom-0 left-0 bg-[#111111] px-6 py-5 text-[#e8e5dc]">
                        <p className={`${eyebrowClass} text-[#e0787f]`}>Verified shops</p>
                        <p className="mt-1 font-semibold">Reviews come from completed jobs</p>
                    </div>
                </div>

                {/* Centered under the photo on phones and tablets, like the community section. */}
                <div className="mx-auto max-w-xl text-center lg:mx-0 lg:max-w-none lg:text-left">
                    <p className={`${eyebrowClass} text-[#5a5a5a]`}>Two sides of the same road</p>
                    <h2
                        id="audience-title"
                        className="mt-4 text-4xl font-semibold uppercase italic leading-none tracking-tight sm:text-5xl"
                    >
                        Ride with confidence.
                        <span className="block text-[#6f6f6f]">Work with purpose.</span>
                    </h2>

                    <div
                        role="group"
                        aria-label="Show features for"
                        className="mt-8 flex justify-center gap-1 border-b border-black/15 lg:justify-start"
                    >
                        {Object.entries(AUDIENCES).map(([key, item]) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={audience === key}
                                onClick={() => setAudience(key)}
                                className={`-mb-px border-b-2 px-4 py-3 text-sm font-semibold ${
                                    audience === key
                                        ? "border-[#842830] text-[#111111]"
                                        : "border-transparent text-[#6f6f6f] hover:text-[#111111]"
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    <p aria-live="polite" className="mt-6 text-[#3a3a3a]">
                        {content.intro}
                    </p>
                    <ul className="mx-auto mt-5 grid max-w-md gap-3 text-left lg:mx-0">
                        {content.points.map((point) => (
                            <li key={point} className="flex items-start gap-3 text-sm">
                                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#842830]" />
                                {point}
                            </li>
                        ))}
                    </ul>

                    {/* A plain link, not the shadcn Button: its dark-theme colours made it vanish on this cream background. */}
                    <Link
                        to="/register"
                        className="mt-8 inline-flex h-12 items-center border border-[#111111] px-7 text-sm font-semibold text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#e8e5dc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#842830] active:bg-[#2a2a2a] active:text-[#e8e5dc]"
                    >
                        {content.cta}
                    </Link>
                </div>
            </div>
        </section>
    )
}

function FinalCallToAction({ primaryLink }) {
    return (
        <section aria-labelledby="cta-title" className="relative isolate overflow-hidden">
            <img src={ctaImage} alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[#090909]/70" />

            <div className="mx-auto flex max-w-[1440px] flex-col items-center px-5 py-32 text-center lg:px-8">
                <p className={`${eyebrowClass} text-[#b8b7b2]`}>Your ride. Your records. Your people.</p>
                <h2
                    id="cta-title"
                    className="mt-4 text-4xl font-semibold uppercase italic leading-none tracking-tight sm:text-6xl"
                >
                    Every good road
                    <span className="block">starts somewhere.</span>
                </h2>
                <Button asChild className="mt-10 h-12 rounded-none bg-[#e8e5dc] px-7 text-[#111111] hover:bg-white">
                    <Link to={primaryLink.to}>{primaryLink.label}</Link>
                </Button>
            </div>
        </section>
    )
}

// The public landing page, built from the Figma "RideHub Landing Page".
export default function HomePage() {
    const { user } = useAuth()

    // Members already have an account, so the main button takes them in instead.
    const primaryLink = user ? { to: homePathFor(user), label: "Go to My RideHub" } : { to: "/register", label: "Join RideHub" }

    return (
        <>
            <Hero primaryLink={primaryLink} />
            <Pillars />
            <CommunitySection />
            <AudienceSection />
            <FinalCallToAction primaryLink={primaryLink} />
        </>
    )
}