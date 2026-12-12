# The Bookkeepers Marketplace: Admin Dashboard

The back-office for **The Bookkeepers Marketplace**. Administrators manage users, vet
bookkeeper applications, approve business owners and (as the remaining screens are
connected) run assessments, training, the marketplace workflow, support and finance.

It is one of four apps that share the NestJS API (`theresamccoy_backend_nestjs`):

| App | Folder | Port | Who it is for |
| --- | --- | --- | --- |
| Public website | `theresamccoy-website` | 3000 | everyone |
| Business-owner dashboard | `theresa-business-owner-dashboard` | 3001 | `business` |
| Bookkeeper dashboard | `theresamccoy-bookkeeper-dashboard` | 3002 | `bookkeeper` |
| **Admin dashboard (this app)** | `theresamccoy-admin-dashboard` | **3003** | `admin` |
| API (`/api/v1`) | `theresamccoy_backend_nestjs` | 5001 | |

Only accounts with the `admin` role can sign in; every page except `/signin` requires one.

Built with **Next.js 15 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4,
NextAuth 4, TanStack Query, Recharts**.

---

## Getting started

### Requirements

- **Node.js 22** (any version supported by Next.js 15 works) and npm.
- The **API running** on `NEXT_PUBLIC_BACKEND_API_URL` (see the backend README), with
  `http://localhost:3003` in its `CORS_ORIGIN`.
- **An admin account.** Admins cannot self-register. In the backend folder, set
  `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` (12+ characters) in `.env`, then
  run `npm run admin:create`.

### Install and run

```bash
npm ci
cp example.env.local .env.local   # then fill in NEXTAUTH_SECRET (see below)
npm run dev                       # http://localhost:3003  (Turbopack)
```

Generate the session secret with `openssl rand -hex 32`. Use `localhost` everywhere
(not `127.0.0.1`), because the API's refresh cookie is host-specific.

> `npm run build && npm start` runs in production mode, which expects an HTTPS API URL
> and secure cookies. Use `npm run dev` for local work over plain HTTP.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_BACKEND_API_URL` | API base including `/api/v1`, e.g. `http://localhost:5001/api/v1`. HTTPS in production. **Note the name: this app does not use `NEXT_PUBLIC_API_URL`.** |
| `NEXTAUTH_SECRET` | Unique random secret per environment. |
| `NEXTAUTH_URL` | This app's URL (`http://localhost:3003`). |
| `NEXT_PUBLIC_WEBSITE_URL` | Public website; hosts the password-recovery pages. |
| `NEXT_PUBLIC_OWNER_DASHBOARD_URL`, `NEXT_PUBLIC_BOOKKEEPER_DASHBOARD_URL`, `NEXT_PUBLIC_ADMIN_DASHBOARD_URL` | Other apps' URLs. |

`.env` / `.env.local` are git-ignored. **Never commit them.**

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server on port 3003 (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Serve the production build on port 3003 |
| `npm run lint` | ESLint |

This app has no test runner or type-check script yet. Run `npx tsc --noEmit` and
`npm run lint` before opening a PR.

---

## Status: what is connected to the API

| Area | Route | Status | API |
| --- | --- | --- | --- |
| Sign in | `/signin` | **Live** | `POST /auth/login`, silent refresh |
| User management | `/users-management` | **Live** | `GET /user`, `PUT /user/:id` (suspend/reactivate), `DELETE /user/:id` |
| Bookkeeper vetting | `/bookkeepers` | **Live** | `GET /bookkeeper/admin/all`, `PATCH /bookkeeper/:id/review` (a reason is required to reject) |
| Business-owner approval | `/business-owners` | **Live** | `GET /businesswoner`, `PATCH /businesswoner/:id/approve` and `/reject` |
| Dashboard overview | `/` | Mock | `GET /dashboard/overview`, `GET /dashboard/chart` |
| Assessment submissions | `/applications`, `/applications/[id]` | Mock | `GET /admin/application-submissions`, `PATCH …/review`, `POST …/evaluate-ai` |
| Add / edit application | `/add-application`, `/edit-application/[id]` | Mock | will become the assessment form builder (`/admin/application-forms`) |
| Not yet built | courses, certificates, requests/meetings/engagements, support inbox, payments, contacts, plans, CMS, analytics, settings | none | see the backend `FRONTEND_INTEGRATION_GUIDE.md` §6 |

Mock screens use sample data from `src/app/(dashboard)/applications/data.ts` and
`add-application/_components/assessment-data.ts`.

---

## How it works

- **Authentication.** `src/lib/auth.ts` (NextAuth credentials, admin role only). The API's
  refresh token is captured server-side at login and kept inside the encrypted session
  cookie, never exposed to browser code. `src/lib/backend-session.ts` renews the access
  token before it expires. If the refresh is rejected the session ends and the
  middleware redirects to `/signin`. The cookie is `next-auth.session-token-admin`.
- **Route protection.** `src/middleware.ts` requires a valid admin token on every route
  except `/signin`, `/api/auth` and static assets.
- **API client.** `src/lib/api.ts` → `apiRequest<T>(path, { method, body, query, timeoutMs })`
  returns the response envelope (`data`, `meta`). It sends `FormData` as multipart, retries
  once on a 401 after the session refreshes, throws `ApiError` (with `status`, `code` and
  field-level `errorSources`) and has a 15 s timeout (`AI_REQUEST_TIMEOUT_MS` = 60 s for
  AI endpoints).
- **Lists.** `src/hooks/use-review-list.ts` handles status filter, debounced search and
  paging for the vetting lists; query defaults are in `src/provider/AppProvider.tsx`.

---

## Project structure

```
src/
├── app/
│   ├── (auth)/signin           # sign-in page
│   ├── (dashboard)/            # overview, users-management, bookkeepers,
│   │                           # business-owners, applications, add/edit-application
│   └── api/auth/[...nextauth]  # NextAuth route
├── components/                 # sidebar, header, pagination, delete modal, review table, ui/ (Radix)
├── hooks/                      # use-review-list, use-debounced-value
├── lib/                        # api (client), auth, backend-session, format, page-config
├── provider/AppProvider.tsx    # TanStack Query + session providers
├── types/next-auth.d.ts
└── middleware.ts               # admin-only route protection
```

---

## Notes for contributors

- Keep commits small and descriptive (`feat:`, `fix:`, `docs:` prefixes are used across
  the other apps).
- When connecting a mock screen, replace its sample data with a `useQuery` against
  `apiRequest`, add loading, empty and error states, and delete the mock data file.
