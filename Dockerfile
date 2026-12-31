FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY server.js ui.tsx ./
COPY public public
RUN npm run build && mkdir /data && chown node /data
ENV HOST=0.0.0.0 DB=/data/board.sqlite
USER node
EXPOSE 3200
CMD ["node","server.js"]
