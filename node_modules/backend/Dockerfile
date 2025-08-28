FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

RUN npm run generate && npm run build

ENV NODE_ENV=production

EXPOSE 4000

CMD ["node", "dist/index.js"]



