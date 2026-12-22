# --- Stage 1: Install dependencies ---
FROM oven/bun:1 AS deps
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# --- Stage 2: Build ---
FROM oven/bun:1 AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Nothing connects to a database at build time; Prisma only needs a well-formed URL.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
ENV NEXT_TELEMETRY_DISABLED=1
# Baked into browser code at build time (docker-compose.yml passes them as build args).
ARG NEXT_PUBLIC_BASE_PATH=""
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH
ARG NEXT_PUBLIC_SUPABASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=""
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY

# Generate Prisma client
RUN bunx prisma generate

# Build Next.js (standalone output)
RUN bun run build

# --- Migrator: one-shot job run by docker compose before the app starts ---
# Applies database migrations, creates the first admin, then sets up Supabase
# (row level security, realtime, storage bucket). See scripts/setup-supabase.ts.
FROM oven/bun:1 AS migrator
WORKDIR /app

# Built from the deps stage only, so it never waits on (or repeats) the Next.js build.
COPY --from=deps /app/node_modules ./node_modules
COPY package.json prisma.config.ts tsconfig.json ./
COPY prisma ./prisma
COPY scripts ./scripts
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" bunx prisma generate

ENV NODE_ENV=production

CMD ["sh", "-c", "bunx prisma migrate deploy && bun run prisma/seed.ts && bun run scripts/setup-supabase.ts"]

# --- Stage 3: Production (default target) ---
FROM oven/bun:1-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Copy standalone build
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3000

CMD ["bun", "server.js"]
