FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm test && npm run build && npm prune --omit=dev && mkdir /data && chown node:node /data
ENV DB_FILE=/data/food.sqlite PORT=3000
USER node
EXPOSE 3000
CMD ["node","server.mjs"]
