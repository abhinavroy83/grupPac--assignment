FROM node:18-alpine

# Install OpenSSL (required by Prisma engine binaries on Alpine)
RUN apk add --no-cache openssl

# Create app directory
WORKDIR /app

# Install dependencies first (layer caching)
COPY package*.json ./
RUN npm ci --only=production

# Copy Prisma schema and generate client
COPY prisma ./prisma
RUN npx prisma generate

# Copy source
COPY . .

# Create storage directory
RUN mkdir -p ./storage/files

# Expose port
EXPOSE 3000

# Start server
CMD ["node", "src/server.js"]
