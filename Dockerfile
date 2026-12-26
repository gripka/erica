FROM node:22-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl tzdata fontconfig font-inter font-dejavu && fc-cache -f

ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine AS runner

WORKDIR /app

RUN apk add --no-cache openssl tzdata fontconfig font-inter font-dejavu && fc-cache -f

ENV NODE_ENV=production
ENV TZ=America/Sao_Paulo

COPY package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY prisma ./prisma
COPY public ./public
COPY docker/entrypoint.sh /app/docker/entrypoint.sh

RUN sed -i 's/\r$//' /app/docker/entrypoint.sh && chmod +x /app/docker/entrypoint.sh
RUN chown -R node:node /app

USER node

EXPOSE 3000

ENTRYPOINT ["/app/docker/entrypoint.sh"]
CMD ["node", "dist/server.js"]
