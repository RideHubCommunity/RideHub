# Testing RideHub

We check RideHub with the flows below. Run them in Chrome, Edge and Firefox, once at desktop size and once at phone size (in DevTools, pick iPhone SE). Some flows change data, so start a full run from fresh demo data. With Docker, run `docker compose down -v` and then `docker compose up`.

All demo accounts use the password `Password123!`

## Visitors

- The landing page loads, and its buttons lead to Register and to the Community.
- In the Community, posts and comments are visible but there is no post box. Pressing Appreciate sends you to the login page.
- In Find a Mechanic, searching for Yamaha shows only matching shops. Pressing Book sends you to the login page.
- The Marketplace shows listings, and a listing opens with its details.
- Opening a member page such as /rider directly sends you to the login page.

## Accounts

- Registering a new rider and a new shop works, and each lands on its own overview. Registering with an email that already exists shows an error.
- Logging in with a wrong password shows an error. Logging in with the right one works.
- After a refresh, you are still logged in. After logging out, you are back on the landing page.
- In Settings, you can change the display name, the email and the password. Deleting an account works too, but only try it with an account you created for testing.

## Riders (log in as giorgi@ridehub.test)

- The Overview shows the "Needs attention" box, the motorcycles, the service bar, recent messages and marketplace activity.
- In My Garage, you can add a motorcycle, edit it, update its mileage and delete it. Its details page shows its service history.
- In the Riding Journal, you can add a ride with a decimal distance such as 12.5 km, open it, edit it and delete it.
- In Maintenance, you can set a reminder, record work for a reminder (which closes it), and filter the service history.
- In Find a Mechanic, booking an open time adds a pending appointment to Appointments, and you can cancel it.
- Log in as dato@ridehub.test to review his completed full service. The review appears on Moto Garage Tbilisi's profile.

## Community and marketplace (any rider)

- You can write a post with and without a photo, then edit and delete it.
- You can comment on a post and appreciate it. The counts update.
- The Popular tab and the Group Rides tab work. You can join and leave a ride, and organize, edit and cancel your own.
- Clicking an upcoming ride or a popular post in the sidebar opens the right tab and outlines that item.
- The posts on your Profile have working comments.
- In the Marketplace, you can save a listing (it appears in Saved Items) and message the seller (the conversation opens in Messages).
- In My Listings, you can create, edit and delete a listing.

## Messages

- Log in as ana@ridehub.test. The Messages link shows 2 unread. Opening each conversation clears its unread count.
- Replying works, and the other person sees the message after logging in.

## Shops (log in as garage@ridehub.test)

- The Workshop Overview shows the pending requests and today's work.
- In Booking Requests, accept one request and decline another. The riders see them as Approved and Declined.
- An accepted appointment appears in the Schedule. Completing it with the final mileage and cost moves it to Completed Jobs and adds it to the rider's service history.
- In Services and Availability, you can add, edit and delete a service and add open times. The new times appear in Find a Mechanic.
- In Shop Profile, you can edit the shop details and the mechanics, and the reviews are visible.
- Shops don't see a Book button in Find a Mechanic.

## Every page

- At phone size, the menu opens as a drawer and scrolls to the bottom. No page scrolls sideways, except the maintenance table inside its own box.
- You can reach the login form and the dialogs with the Tab key, and Esc closes a dialog.
- With Docker, http://localhost:8080 redirects to https://localhost:8443.