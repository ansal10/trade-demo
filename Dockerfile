# Use Node 24 as base image
FROM node:24-alpine AS base

# Install build dependencies for better-sqlite3
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    sqlite

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json yarn.lock ./

# Install dependencies
RUN yarn install --frozen-lockfile

# Test stage - runs tests
FROM base AS test
COPY . .
RUN yarn test

# Build stage - builds the application
FROM base AS build
COPY . .
RUN yarn build

# Production stage
FROM node:24-alpine AS production

# Install runtime dependencies for better-sqlite3
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    sqlite

WORKDIR /app

# Copy package files and install production dependencies only
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --production

# Copy built application from build stage
COPY --from=build /app/dist ./dist

# Expose port 3000
EXPOSE 3000

# Set environment variable for port
ENV PORT=3000
ENV NODE_ENV=production

# Run the production build
CMD ["yarn", "start:prod"]
