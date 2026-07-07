FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY src ./src
COPY scripts ./scripts

# data/ is mounted as a volume (state.json, session file, google key)
VOLUME ["/app/data"]

CMD ["node", "src/index.js"]
