
# Use Node.js as the base image
FROM node:22-alpine

# Set the working directory
WORKDIR /app

# Copy package configuration
COPY package.json ./

# Copy application and test files
COPY app.js app.test.js ./

# Copy portal pages
COPY pages ./pages

# Set environment variables
ENV PORT=3000
ENV DATA_DIR=/app/data

# Create data directory
RUN mkdir -p /app/data

# Expose application port
EXPOSE 3000

# Start the application
CMD ["node", "app.js"]
