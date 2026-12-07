# Step 1: build the website with Node.js.
FROM node:26-slim AS build
WORKDIR /app

# Packages first: Docker reuses this step when only the code changes.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# The website calls the API on its own address (/api), and Caddy passes those calls to the backend.
ENV NEXT_PUBLIC_API_URL=/api \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Step 2: run the built website with Node.js.
# "standalone" (in next.config.mjs) copies only the files the server needs.
FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

# Run as the normal "node" user, not as root.
USER node
EXPOSE 3000
CMD ["node", "server.js"]