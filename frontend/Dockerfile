FROM node:22-alpine

WORKDIR /app

# Copy package files first (for better caching)
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY . .

# Expose Vite's default port
EXPOSE 5173

# Use Vite's host option to bind to all interfaces
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
