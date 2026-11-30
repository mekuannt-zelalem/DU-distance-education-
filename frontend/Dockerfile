# --- Build stage -----------------------------------------------------------
FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# The SPA talks to the API through the nginx reverse proxy by default.
ARG VITE_API_URL=/api/v1
ARG VITE_USE_REMOTE_API=true
ENV VITE_API_URL=$VITE_API_URL \
    VITE_USE_REMOTE_API=$VITE_USE_REMOTE_API

RUN npm run build

# --- Serve stage -----------------------------------------------------------
FROM nginx:1.27-alpine

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
