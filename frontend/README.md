# RideHub frontend

This is the website part of RideHub, built with React, Vite, Tailwind CSS and shadcn/ui. It gets all of its data from the FastAPI backend. To run the whole project, follow the README in the main folder.

## Commands

Run these inside the frontend folder:

- `npm run dev` starts the website at http://localhost:5173
- `npm run lint` checks the code
- `npm run build` builds the final files into the dist folder

## How the code is organized

The assignment suggests a src folder with components, pages and api/api.js. We kept the same idea, with Vite's file names:

- src/pages has one file for each page, grouped into auth, rider, workshop and shared.
- src/components has the parts the pages are built from, grouped by feature. The shadcn/ui components are in src/components/ui.
- src/api/client.js is our api.js. It creates one axios instance with the backend address and adds the login token to every request.
- src/auth keeps the login state with React Context and protects the member pages.
- src/lib has small helpers, such as date and price formatting.
- App.jsx defines the routes and main.jsx starts the app. They are Vite's versions of App.js and index.js.