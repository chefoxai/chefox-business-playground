FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-package-lock
# Normalize ownership and readable/traversable permissions for the non-root runtime user.
# Host files can arrive with restrictive modes (for example 0600), which otherwise
# prevents the node user from loading server.js after the image is built.
COPY --chown=node:node --chmod=u=rwX,go=rX src ./src
COPY --chown=node:node --chmod=u=rwX,go=rX migrations ./migrations
ENV NODE_ENV=production
EXPOSE 3001
USER node
CMD ["node", "src/server.js"]
