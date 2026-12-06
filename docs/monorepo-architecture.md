# Gurusthan Connect — Monorepo Architecture (Phase 1)

## Workspace Layout
- `apps/web` (`@gurusthan/web`) — Frontend Next.js App Router workspace manifest
- `apps/api` (`@gurusthan/api`) — Backend API service workspace manifest
- `packages/shared` (`@gurusthan/shared`) — Shared TypeScript types, constants, and pure INR/paisa formatters
- `prisma/` — Centralized Prisma schema and PostgreSQL migration history (single source of truth)
- `docs/` — Architecture and Railway deployment documentation
- `scripts/` — Local development and maintenance scripts

## Phase 1 Status
The monorepo workspace structure is established via npm workspaces while preserving the runnable Next.js application in `src/` at the repository root.
