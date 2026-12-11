FROM node:22-bookworm-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV OFFICE_HOST=0.0.0.0
ENV OFFICE_PORT=4310
ENV OFFICE_LANG=vi

EXPOSE 4310

CMD ["node", "server/index.mjs"]
