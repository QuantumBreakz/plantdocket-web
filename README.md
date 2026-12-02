# PlantDocket Web

Web planning for a factory document workspace with revision history, remarks, and departmental approvals. Staff can find the current approved revision of a drawing, policy, or office document.

Backend repository: [plantdocket-backend](https://github.com/QuantumBreakz/plantdocket-backend).

## Getting started

Next.js 16 (App Router) on Node.js 24. The backend dev stack must be running first: in `plantdocket-backend` run `make dev-up migrate-dev seed-dev`, then `make library` and `make transfer`.

```bash
nvm use
pnpm install
cp .env.example .env.local
pnpm db:migrate               # session table in the web database
pnpm dev                      # http://localhost:3000
pnpm verify                   # lint, typecheck, unit tests, contract check
pnpm test:browser             # Playwright journeys in Chromium and Firefox
PD_TEST_R2=1 pnpm test:browser # also the upload legs against the real R2 bucket
```

How it fits together:

- The browser only talks to this server. Business calls go to `/api/v1/*`, which forwards allowlisted routes (`src/server/caller.ts`) to the private services with a signed employee context.
- Sessions are server-held (`src/server/session.ts`). The host-only, HttpOnly cookie carries a random ID. Mutations require the expected `Origin` plus the session CSRF token.
- API types are generated from the pinned contract (`contracts/openapi.yaml` + `openapi.lock`). Run `pnpm contract:sync` after the backend contract changes.
- Uploads (`src/client/upload.ts`) hash the file incrementally, then send 16 MiB parts straight to the signed R2 URL, two at a time. After a reload, the user reselects the same file; its size and SHA-256 must match before the upload resumes from the parts storage already accepted.
- Each document has a page with its current approved revision, full history, downloads, restore-as-draft and trash (`/w/{workspace}/d/{document}`). Downloads ask for a fresh 60-second link for one exact revision and hand it to the browser's download manager.
- Guest invitation and download pages are served by the backend Sharing service on its own hostname, not by this app.

## Planning documents

- [Master Documents](https://github.com/QuantumBreakz/plantdocket-backend/blob/main/docs/README.md)
- [Web delivery plan](docs/frontend-delivery.md)
- [Frontend repository scaffold](docs/scaffolding/frontend.md)
- [MVP scope](https://github.com/QuantumBreakz/plantdocket-backend/blob/main/docs/mvp/01-scope.md)
- [Feature verification matrix](https://github.com/QuantumBreakz/plantdocket-backend/blob/main/docs/delivery/05-feature-verification.md)

## Write-ups

Design notes from this project, with tested Go code:

- [Multi-step document approval in Go: keep the old revision effective until the last step approves](https://aliahmed.si/blog/document-approval-workflow-go/)
- [Email one-time codes for guest file sharing in Go: hashing, attempt limits, expiry and races](https://aliahmed.si/blog/email-otp-guest-file-sharing-go/)
- [HTTP Range requests in Go: resumable downloads, 206 and 416, If-Range, and capping multipart ranges](https://aliahmed.si/blog/http-range-requests-go/)
