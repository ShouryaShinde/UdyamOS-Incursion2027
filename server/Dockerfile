
# Production Node.js backend
FROM node:22-alpine

WORKDIR /app

# Install production dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Copy application source
COPY --chown=node:node . .

# Ensure uploads directory exists and is writable
RUN mkdir -p uploads && chown -R node:node uploads

# Run as non-root user
USER node

EXPOSE 5000

CMD ["node", "server.js"]
