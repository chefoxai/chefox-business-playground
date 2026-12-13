FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-package-lock
COPY src ./src
COPY migrations ./migrations
ENV NODE_ENV=production
EXPOSE 3001
USER node
CMD ["node", "src/server.js"]
