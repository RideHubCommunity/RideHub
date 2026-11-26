import { BrowserRouter, Link, Route, Routes } from "react-router-dom"

import AuthProvider from "@/auth/AuthProvider"
import ProtectedRoute from "@/auth/ProtectedRoute"
import { useAuth } from "@/auth/authContext"

import MemberLayout from "@/components/layout/MemberLayout"
import AdaptiveLayout from "@/components/layout/AdaptiveLayout"
import {
  RIDER_LINKS,
  SETTINGS_LINK,
  SHARED_LINKS,
  SHOP_LINKS,
  PROFILE_LINK
} from "@/components/layout/memberNavigation"

import PublicLayout from "@/components/layout/PublicLayout"
import HomePage from "@/pages/HomePage"

import RegisterPage from "@/pages/auth/RegisterPage"

import GaragePage from "@/pages/rider/GaragePage"

import MotorcycleDetailsPage from "@/pages/rider/MotorcycleDetailsPage"

import JournalPage from "@/pages/rider/JournalPage"
import MaintenancePage from "@/pages/rider/MaintenancePage"
import ProfilePage from "@/pages/rider/ProfilePage";
import RiderOverviewPage from "@/pages/rider/RiderOverviewPage";
import AppointmentsPage from "@/pages/rider/AppointmentsPage";
import BookingRequestsPage from "@/pages/workshop/BookingRequestsPage";
import CompletedJobsPage from "@/pages/workshop/CompletedJobsPage";
import ServicesPage from "@/pages/workshop/ServicesPage";
import SchedulePage from "@/pages/workshop/SchedulePage";
import WorkshopOverviewPage from "@/pages/workshop/WorkshopOverviewPage";
import ShopProfilePage from "@/pages/workshop/ShopProfilePage";
import FindMechanicPage from "@/pages/shared/FindMechanicPage"
import CommunityPage from "@/pages/shared/CommunityPage";
import MarketplacePage from "@/pages/shared/MarketplacePage";
import MyListingsPage from "@/pages/shared/MyListingsPage";
import MessagesPage from "@/pages/shared/MessagesPage";
import SettingsPage from "@/pages/shared/SettingsPage";
import SavedItemsPage from "@/pages/shared/SavedItemsPage";
import RideDetailsPage from "@/pages/rider/RideDetailsPage"
import RideFormPage from "@/pages/rider/RideFormPage"

import LoginPage from "@/pages/auth/LoginPage"

function NotFoundPage() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-4 text-[#a1a1a1]">
        Check the address or return to the home page.
      </p>
      <Link to="/" className="mt-6 inline-block underline underline-offset-4">
        Back to RideHub
      </Link>
    </section>
  )
}

// A member page that isn't built yet. MemberLayout already adds the padding.
function MemberPlaceholder({ title }) {
  const { user } = useAuth()
  const accountType = user.role === "shop" ? "mechanic shop" : "rider"

  return (
    <section>
      <h1 className="text-3xl font-semibold uppercase italic tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="mt-4 text-[#b8b7b2]">
        You're logged in as {user.email} with a {accountType} account.
      </p>
      <p className="mt-2 text-[#a1a1a1]">This page is coming soon.</p>
    </section>
  )
}

const MEMBER_PAGES = {
  "/rider/garage": <GaragePage />,
  "/rider/journal": <JournalPage />,
  "/rider/maintenance": <MaintenancePage />,
  "/rider/appointments": <AppointmentsPage />,
  "/workshop/bookings": <BookingRequestsPage />,
  "/workshop/completed": <CompletedJobsPage />,
  "/workshop/services": <ServicesPage />,
  "/workshop": <WorkshopOverviewPage />,
  "/workshop/schedule": <SchedulePage />,
  "/workshop/profile": <ShopProfilePage />,
  "/saved": <SavedItemsPage />,
  "/my-listings": <MyListingsPage />,
  "/messages": <MessagesPage />,
  "/settings": <SettingsPage />,
  "/rider": <RiderOverviewPage />,
  "/rider/profile": <ProfilePage />,
}

function memberRoutes(links) {
  return links.map(({ label, to }) => (
    <Route key={to} path={to} element={MEMBER_PAGES[to] ?? <MemberPlaceholder title={label} />} />
  ))
}


export default function App() {
  return (
    <BrowserRouter>
      {/* Inside the router, so pages that use login state can also redirect. */}
      <AuthProvider>
        <Routes>
          {/* Public pages: top header. */}
          <Route element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Open to everyone: public header for visitors, sidebar for members. */}
          <Route element={<AdaptiveLayout />}>
            <Route path="/community" element={<CommunityPage />} />
            <Route path="mechanics" element={<FindMechanicPage />} />
            <Route path="/marketplace" element={<MarketplacePage />} />
          </Route>

          {/* Member pages: sidebar layout. The outer check needs any login;
              the inner checks limit each group to one account type. */}
          <Route element={<ProtectedRoute />}>
            <Route element={<MemberLayout />}>
            <Route element={<ProtectedRoute role="rider" />}>
                {memberRoutes(RIDER_LINKS)}
                {memberRoutes([PROFILE_LINK])}
                <Route path="/rider/garage/:id" element={<MotorcycleDetailsPage />} />
                <Route path="/rider/journal/new" element={<RideFormPage />} />
                <Route path="/rider/journal/:id" element={<RideDetailsPage />} />
                <Route path="/rider/journal/:id/edit" element={<RideFormPage />} />
              </Route>              
              <Route element={<ProtectedRoute role="shop" />}>{memberRoutes(SHOP_LINKS)}</Route>
              {memberRoutes([...SHARED_LINKS, SETTINGS_LINK])}
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}