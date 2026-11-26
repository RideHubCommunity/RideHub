# Step 1: build the website into plain files (HTML, CSS, JavaScript) with Node.js.
FROM node:22-slim AS build
WORKDIR /app

# Packages first: Docker reuses this step when only the code changes.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# The website calls the API on its own address (/api), and Caddy passes those calls to the backend.
ENV VITE_API_URL=/api
RUN npm run build

# Step 2: serve the built files with Caddy, a small web server. Node.js isn't needed anymore.
FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv