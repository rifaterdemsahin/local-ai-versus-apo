# Fly.io image: plain Node, no dependencies to install.
FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/data

COPY server.mjs package.json ./
COPY public ./public
COPY spec ./spec

RUN mkdir -p /data && chown -R node:node /data /app
USER node

EXPOSE 8080
CMD ["node", "server.mjs"]
