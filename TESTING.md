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
- After logging in, DevTools (Application, then Cookies) shows the `ridehub_refresh` cookie as HttpOnly, Secure and SameSite Strict. If you change the `ridehub_token` value in Local Storage and open another page, the Network tab shows a refresh with status 200, the page still loads, and the token has a new value.
- In Settings, you can change the display name, the email and the password. Deleting an account works too, but only try it with an account you created for testing.
- Logging in 6 times with a made-up email such as nobody@ridehub.test and any password shows "Too many failed login attempts. Try again in 15 minutes." on the 6th try. Use a made-up email so the demo accounts stay usable. Restarting Docker clears the count.

## Email notifications (Mailpit at http://localhost:8025)

- Log in as ugur@ridehub.test and book a service at Moto Garage Tbilisi. Mailpit shows "New booking request" sent to garage@ridehub.test, with Ugur's bike, the service, the time in Tbilisi time and his notes. Replying to it goes to ugur@ridehub.test.
- Log in as garage@ridehub.test and confirm the request. Mailpit shows "Confirmed" sent to ugur@ridehub.test. Declining a request sends "Declined" instead, and completing a job sends "is ready" with the final cost and mileage.
- Cancelling an appointment as the rider sends no email.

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


## Automated tests

RideHub includes automated frontend testing using Vitest,
React Testing Library, and Playwright.

### Unit and component tests

Unit and component tests are located in `frontend/src/test/`.

The tests use Vitest, React Testing Library, jsdom, and mocked
API responses to verify frontend functionality independently
of the running backend and database.

#### Coverage

| Functional area | Tests |
|---|---:|
| Utilities and authentication | 116 |
| Next.js navigation helper | 16 |
| Community | 80 |
| Motorcycle garage | 99 |
| Riding journal | 104 |
| Maintenance and reminders | 219 |
| Appointments and workshop management | 338 |
| Marketplace | 358 |
| Messaging | 235 |
| Date, time, scheduling, shops and availability utilities | 200 |
| **Total** | **1765** |

The tests cover:

- Protected routes and unauthenticated visitor redirects.
- Authentication, registration, session management, and API errors.
- Component rendering and user interactions.
- Form validation and submission.
- Loading, empty, success, and error states.
- Motorcycle creation, editing, mileage updates, and deletion.
- Community posts, editing, and user interactions.
- Riding journal entries and maintenance records.
- Maintenance reminders and service history.
- Appointment booking, cancellation, and workshop requests.
- Marketplace listings and saved items.
- Messaging and conversation management.
- Date formatting, scheduling, availability, and other utility functions.

#### Running unit and component tests

From the repository root:

```sh
cd frontend
npm ci
npm test
```

Docker and a running backend are not required for these tests.

The pages use `src/lib/router.jsx` for links and navigation, a small helper on top of Next.js's router. In the tests, `vitest.config.mjs` swaps it for React Router, so each test can open a page at any address inside a MemoryRouter. `router.test.jsx` tests the helper itself with a mocked Next.js router.


To measure the code coverage:

```sh
npm run test:coverage
```

In our last run, the unit and component tests covered 59% of the frontend code (lines)


To run a specific test file:

```sh
npx vitest run src/test/ProtectedRoute.test.jsx
```

To run Vitest in watch mode during development:

```sh
npx vitest
```

### End-to-end tests

End-to-end (E2E) tests are located in `frontend/tests/`.

Playwright tests interact with the running RideHub application,
including the frontend, backend API, and database.

Playwright is configured to use:

- Chromium (Desktop Chrome)
- Firefox (Desktop Firefox)
- WebKit (Desktop Safari)
- Base URL: https://localhost:8443
- Local HTTPS certificate errors ignored
- Sequential execution using one worker
- Screenshots, videos, and traces retained on failure
- HTML test reports

#### Automated E2E flows

| Test file | Automated coverage |
|---|---|
| `visitor.spec.js` | Landing page, registration navigation, community access, comment expansion, authentication requirements, and protected route redirects. |
| `authentication.spec.js` | Invalid credentials, successful login, session persistence after refresh, logout, and protected route access after logout. |
| `motorcycle.spec.js` | Motorcycle creation, editing, mileage updates, persistence after refresh, deletion, and verification that the deleted motorcycle is inaccessible. |
| `appointment.spec.js` | Appointment booking, pending status, workshop approval, rider cancellation, cancellation persistence, and restoration of the original availability slot. |
| `security.spec.js` | Content Security Policy with a new nonce on every page, the nonce on the page's own scripts, the other security headers, no server software header, and the HTTP to HTTPS redirect. |

The appointment test uses separate authenticated rider and
workshop browser sessions to verify interactions between
both account types.

#### Running end-to-end tests

Docker Desktop must be running before executing the E2E tests.

From the repository root, start the application:

```sh
docker compose up -d
docker compose ps
```

Verify that the application is available at:

https://localhost:8443/

From the repository root, install the frontend dependencies
and Playwright browsers:

```sh
cd frontend
npm ci
npx playwright install
```

Run all E2E tests across all configured browsers:

```sh
npm run test:e2e
```

Run all E2E tests using Chromium only:

```sh
npx playwright test --project=chromium
```

Run an individual E2E test:

```sh
npx playwright test tests/appointment.spec.js
```

Run tests with a visible browser:

```sh
npx playwright test --project=chromium --headed
```

Open the Playwright HTML report:

```sh
npx playwright show-report
```

### Test data and cleanup

The E2E tests require the RideHub demo data and working
demo accounts.

The motorcycle and appointment tests generate unique
identifiers to distinguish test-created records from
existing application data.

The motorcycle test deletes its test-created motorcycle.
The appointment test cancels its test-created appointment
and verifies that the reserved time slot becomes available
again.

Cancelled appointment records remain in the database
as part of the application's appointment history.

Best-effort cleanup is included for unexpected failures.
If a test is interrupted, inspect the test-created records
before running the test again.

The appointment test requires an existing rider motorcycle,
an available workshop service, and a future open time slot
at Moto Garage Tbilisi.

A database reset is not normally required between automated
test runs.

Do not reset a database containing important user data.
Running `docker compose down -v` removes Docker volumes
and their stored database contents.

### Automated test results

Final regression results:

| Test category | Passed | Failed |
|---|---:|---:|
| Vitest test suites | 60 | 0 |
| Unit and component tests | 1765 | 0 |
| Playwright - Chromium | 5 | 0 |
| Playwright - Firefox | 5 | 0 |
| Playwright - WebKit | 5 | 0 |
| **Total individual test executions** | **1780** | **0** |

All five automated E2E flows passed across all three
configured browser engines in the final regression run.

The appointment test was updated to distinguish unique
test appointments from previously cancelled appointments,
allowing repeated execution without a database reset.

After the move to Next.js, logging out in Firefox and WebKit
sometimes ended on the login page instead of the landing
page, because the member page noticed the logout before the
landing page had loaded. ProtectedRoute now sends users who
just logged out to the landing page, and the authentication
test passes in all three browsers. This timing problem may
also explain the intermittent WebKit logout failure seen in
an earlier run.

All four automated E2E flows passed across all three
configured browser engines in the final regression run.

The appointment test was updated to distinguish unique
test appointments from previously cancelled appointments,
allowing repeated execution without a database reset.

An intermittent WebKit logout failure occurred during an
earlier regression run. The authentication test subsequently
passed both independently and during the final full
cross-browser regression. The original cause was not
established.

### Testing limitations

- Unit and component tests use mocked API responses and
  do not independently establish backend correctness.
- The automated tests cover selected application behavior,
  not every possible user workflow or input.
- Passing test counts do not represent a measured source
  code coverage percentage.
- Playwright tests use desktop browser configurations.
- Microsoft Edge and mobile viewport testing remain part
  of the manual testing process.
- WebKit testing does not replace testing on an actual
  Safari installation or physical Apple device.
- Manual accessibility, responsive layout, and other
  workflows not included in the automated suite should
  still be verified using the manual testing instructions
  above.

### Backend tests

The backend has 58 pytest tests in RideHub/tests. They run the real FastAPI app against a temporary in-memory database, so SQL Server doesn't need to be running. In our last run all 58 passed and they cover 94% of the backend code.

Run them in the RideHub backend folder, with uv:

```powershell
uv run pytest --cov=app --cov-report=term-missing
```

The TOTAL line at the end of the report shows the coverage percentage