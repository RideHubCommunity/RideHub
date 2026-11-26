# RideHub frontend

This folder is the website part of RideHub. It is built with React and Vite, styled with Tailwind CSS and shadcn/ui, and gets all its data from the backend's API.

To run the whole project (database, backend and website), follow the README in the repository folder.

## Commands

Run these inside the frontend folder:

- `npm run dev` starts the website at http://localhost:5173 and reloads it when you save a file.
- `npm run lint` checks the code for mistakes.
- `npm run build` creates the finished website files in the dist folder.
- `npm run preview` shows the files from dist at http://localhost:4173.

## Folders in src

- pages: one file for each page
- components: the parts that pages are built from, grouped by feature
- lib: small helper functions, such as date and price formatting
- api: the connection to the backend
- auth: the login state and the pages only members can open
- assets: images