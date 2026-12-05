# ---- deps ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/shared-config/package.json packages/shared-config/
RUN npm install

COPY . .

EXPOSE 4000
CMD ["npm", "run", "start", "--workspace", "@recruit/api"]
