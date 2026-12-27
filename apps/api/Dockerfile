FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate
COPY apps/api ./apps/api
RUN npm run build -w api
EXPOSE 4000
CMD ["sh","-c","npx prisma migrate deploy && npx tsx prisma/seed.ts && node apps/api/dist/index.js"]
