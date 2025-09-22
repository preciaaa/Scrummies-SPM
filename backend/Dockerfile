FROM node:22-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY . .

EXPOSE 5000

# Development command (use nodemon for hot reload)
CMD ["npm", "run", "dev"]
