# RideHub frontend

This is the website part of RideHub, built with Next.js (React), Tailwind CSS and shadcn/ui. It gets all of its data from the FastAPI backend. To run the whole project, follow the README in the main folder.

## Commands

Run these inside the frontend folder:

- `npm run dev` starts the website at http://localhost:3000
- `npm run lint` checks the code
- `npm test` runs the unit and component tests, and `npm run test:coverage` also measures coverage
- `npm run test:e2e` runs the Playwright tests against the Docker site
- `npm run build` builds the production website into the .next folder

## How the code is organized

The assignment suggests a src folder with components, pages and api/api.js. We kept the same idea, with Next.js's file names:

- src/app has the routes. Each folder is a web address, and its page.jsx shows the matching page from src/views. The folders in parentheses, (public), (open) and (member), group the pages by who can see them and don't appear in the address. Their layout.jsx files add the header, the member sidebar and the login check.
- src/views has one file for each page, grouped into auth, rider, workshop and shared. Next.js reserves the name "pages", so this folder is called views.
- src/components has the parts the pages are built from, grouped by feature. The shadcn/ui components are in src/components/ui.
- src/api/client.js is our api.js. It creates one axios instance with the backend address and adds the login token to every request.
- src/auth keeps the login state with React Context and protects the member pages.
- src/lib has small helpers, such as date and price formatting. src/lib/router.jsx gives the pages simple links and navigation on top of Next.js's router.
- src/proxy.js runs before every page and adds the Content Security Policy with a new random nonce.
- src/test has the Vitest tests, and tests has the Playwright tests.