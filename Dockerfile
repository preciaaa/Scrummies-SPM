# Build stage
FROM node:20-alpine AS build-stage

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code and build
COPY . .
RUN npm run build

# Production stage with http-server
FROM node:20-alpine AS production-stage

# Install http-server globally
RUN npm install -g http-server

# Copy built files
COPY --from=build-stage /app/dist /app

WORKDIR /app

# Expose port 8080
EXPOSE 8080

# Start http-server
CMD ["http-server", ".", "-p", "8080"]
