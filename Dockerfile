# Use Node 24 as base image
FROM node:24-alpine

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

# Copy source code
COPY . .

# Build the application
RUN yarn build

# Expose port 3000
EXPOSE 3000

# Set environment variable for port
ENV PORT=3000

# Run the production build
CMD ["yarn", "start:prod"]
