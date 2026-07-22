# ── Stage 1: Build ────────────────────────────────────────────────────────────
FROM node:20-slim AS builder

# Install system dependencies needed by native Node packages (sharp, tesseract.js)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install pnpm
RUN npm install -g pnpm@10

WORKDIR /app

# Copy package files first for layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Install all dependencies
RUN pnpm install --frozen-lockfile

# Copy source and build
COPY . .
RUN pnpm run build

# ── Stage 2: Production ──────────────────────────────────────────────────────
FROM node:20-slim

# Install runtime system libraries
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g pnpm@10

WORKDIR /app

# Copy package files and install prod-only deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

# Copy built output from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/eng.traineddata ./eng.traineddata
COPY --from=builder /app/public ./public

# TF.js and Tesseract environment
ENV NODE_ENV=production
ENV PORT=8080
ENV TESSDATA_PREFIX=/app
ENV NODE_OPTIONS="--max-old-space-size=450"

EXPOSE 8080

CMD ["node", "dist/server/node-build.mjs"]
