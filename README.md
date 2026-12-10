# RecruitHub — Job Recruitment System

A centralized recruitment platform combining three products in one:

1. **Job Portal** — connects jobseekers with employers.
2. **Recruitment Management System (ATS)** — manages the complete hiring
   process: applications, shortlisting, interviews, and decisions.
3. **AI Recruitment Intelligence** — job/candidate matching, candidate
   ranking, job recommendations, skill extraction, salary estimation, and
   duplicate detection.

## Architecture

Modular monolith + a separate internal AI service (deliberately **not**
microservices):

```
┌──────────────────────────────────────────────────────────────┐
│  Presentation:  Next.js + React + TypeScript + Tailwind      │
│                 Jobseeker · Employer · Admin dashboards      │
└──────────────────────────┬───────────────────────────────────┘
                           │ HTTPS / REST (JWT cookies)
┌──────────────────────────▼───────────────────────────────────┐
│  Backend:  Express.js + TypeScript (apps/api)                │
│  Auth · Users · Companies · Jobs · Applications · Interviews │
│  Subscriptions · Payments · Notifications · Admin             │
│  Sequelize ORM ──► PostgreSQL                                │
└──────────────────────────┬───────────────────────────────────┘
                           │ internal HTTP + X-Internal-API-Key
┌──────────────────────────▼───────────────────────────────────┐
│  AI service:  Python + FastAPI (apps/ai-service)             │
│  Skill matching · Job-candidate matching · Recommendations   │
│  Candidate ranking · Salary estimation · Duplicate detection │
└──────────────────────────────────────────────────────────────┘
```

Request flow (example: recommended jobs):
`Next.js → Express (auth + data) → FastAPI (scoring) → Express → Next.js`

## Tech stack

| Layer          | Technology                                        |
| -------------- | ------------------------------------------------- |
| Frontend       | Next.js 15, React 19, TypeScript, Tailwind CSS, shadcn/ui-style components |
| Backend        | Node.js, Express 5, TypeScript, Zod, JWT + httpOnly cookies |
| AI service     | Python 3.12, FastAPI, Pydantic, RapidFuzz         |
| Database       | PostgreSQL 16 + Sequelize ORM (Umzug migrations)  |
| Testing        | Vitest + React Testing Library · Vitest + Supertest · Pytest |
| Infra          | Docker Compose, Vercel (web) + container hosting (api/ai) |

## Repository layout

```
├── apps/
│   ├── web/           Next.js frontend (public site + 3 role dashboards)
│   ├── api/           Express REST API (/api/v1/...) + Sequelize models
│   └── ai-service/    FastAPI internal AI endpoints (/ai/...)
├── packages/
│   ├── shared-types/  Types & constants shared by web + api
│   └── shared-config/ Shared ESLint config
├── docs/              Proposal, architecture, ER diagrams, API docs
├── scripts/           setup.ps1 and other dev scripts
├── docker-compose.yml Postgres + api + web + ai-service
└── .env.example       Root env template (docker-compose)
```

## Quick start

**Prerequisites:** Node ≥ 20, Python ≥ 3.10, Docker (for PostgreSQL).

```powershell
# Windows — one-shot setup (deps, venv, .env files)
.\scripts\setup.ps1
```

```bash
# macOS / Linux
npm install
(cd apps/ai-service && python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Then, for everyone:

```bash
docker compose up -d postgres       # start PostgreSQL
npm run db:migrate -w @recruit/api  # apply migrations
npm run db:seed -w @recruit/api     # seed skills dictionary + demo admin
                                    # (admin@recruit.local / Admin123!)
npm run dev                         # web :3000 · api :4000 · ai :8000
```

| Service     | URL                              |
| ----------- | -------------------------------- |
| Web app     | http://localhost:3000            |
| REST API    | http://localhost:4000/api/v1     |
| AI service  | http://localhost:8000 (internal) |
| API docs    | http://localhost:4000/api/v1/docs *(planned)* · AI: http://localhost:8000/docs |

### Useful scripts

```bash
npm run dev            # all three services
npm run test           # all workspace tests
npm run typecheck      # TypeScript across workspaces
npm run lint           # ESLint
npm run db:migrate     # apply DB migrations (api workspace)
npm run db:seed        # seed reference data (api workspace)
```

## REST API (versioned)

All endpoints live under `/api/v1` and return a standard envelope:

```jsonc
// success
{ "success": true, "data": { ... } }
// failure
{ "success": false, "message": "...", "errors": [{ "field": "email", "message": "..." }] }
```

| Module            | Example endpoints                                      |
| ----------------- | ------------------------------------------------------ |
| Auth              | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| Users             | `GET/PATCH /users/me`                                  |
| Skills            | `GET /skills?q=` (shared dictionary)                   |
| Jobseekers        | `GET/PUT /jobseekers/profile`, `PUT /jobseekers/profile/skills` |
| Companies         | `GET/POST /companies`, `GET /companies/mine`, `GET/PATCH /companies/:id`, `POST /companies/:id/verify` |
| Jobs              | `GET /jobs` (search/filters/pagination), `GET /jobs/mine`, `POST /jobs`, `GET/PATCH /jobs/:id`, `GET /jobs/:id/match`, `POST /jobs/:id/publish`, `POST /jobs/:id/close`, `DELETE /jobs/:id` |
| Applications      | `POST /applications`, `GET /applications(/mine)`, `GET /applications/:id(/history)`, `PATCH /applications/:id/status` |
| Interviews        | `GET /interviews`, `POST /interviews`, `PATCH /interviews/:id`, `POST /interviews/:id/feedback` |
| Resumes           | `POST /resumes` (upload), `GET /resumes`, `GET /resumes/:id/download`, `DELETE /resumes/:id` |
| Recommendations   | `GET /recommendations/jobs`, `GET /recommendations/candidates` |
| Employers         | `GET /employers/analytics` (own company's hiring stats) |
| Notifications     | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| Subscriptions     | `GET /subscriptions/plans`, `GET /subscriptions/me`, `POST /subscriptions`, `POST /subscriptions/cancel` |
| Payments          | `GET /payments`, `POST /payments/checkout`, `POST /payments/webhook`, `POST /payments/:id/confirm`, `GET /payments/:id/invoice`, `POST /payments/:id/refund` |
| Admin             | `GET /admin/dashboard`, `GET /admin/users`, `PATCH /admin/users/:id/status`, `GET /admin/companies`, `GET /admin/jobs` (admin role required) |

Visibility rules (Phase 4): public search returns only `published` jobs of
`active` (verified) companies; drafts are visible to their owner/admin only;
company moderation starts as `pending` until an admin verifies it.

ATS rules (Phase 5): candidates see only their own applications/interviews;
employers see applicants of their own company's jobs (404 for everyone
else — existence is secret). Status moves are validated against
`APPLICATION_STATUS_TRANSITIONS` and appended to
`application_status_histories`; scheduling an interview advances
`shortlisted → interview_scheduled`, recording feedback advances
`interview_scheduled → interview_completed`. The matrix is forward-only —
cancelling an interview does not rewind the pipeline.

AI integration (Phase 6): Express is the API's only caller of the AI
service — `GET /recommendations/jobs` scores published jobs against the
caller's profile (already-applied jobs excluded),
`GET /recommendations/candidates?jobId=` ranks a job's applicants
(owner/admin only), and `GET /jobs/:id/match` explains a jobseeker's fit
for one listing. Every response carries matched/missing skills, a
per-criterion breakdown and an explanation. If FastAPI is unreachable the
endpoints answer `503` rather than returning partial scores.

The AI service is **internal only** — every `/ai/*` request must carry the
`X-Internal-API-Key` header; Express adds it when calling FastAPI.

| AI endpoint               | Purpose                                  |
| ------------------------- | ---------------------------------------- |
| `POST /ai/match/jobs`     | Score one job vs one candidate           |
| `POST /ai/match/candidates` | Score many candidates for a job        |
| `POST /ai/rank/candidates`  | Rank applicants (rank + breakdown)     |
| `POST /ai/recommend/jobs`   | Content-based job recommendations      |
| `POST /ai/extract-skills`   | Extract known skills from free text   |
| `POST /ai/estimate-salary`  | Percentile salary estimate            |
| `POST /ai/screen-job`       | Rule-based scam screening (advisory)  |
| `POST /ai/detect-duplicates` | Pairwise duplicate-text detection    |

> **Important:** match scores and rankings are *decision-support*
> information, never an automated hiring verdict. Every response includes
> the matched/missing skills and a breakdown so both sides can inspect and
> correct the underlying criteria. The moderation endpoints follow the
> same rule: scam flags and duplicate scores are advisory prompts for
> human review — nothing is auto-rejected or auto-merged. Final decisions
> stay with humans.

Platform operations (Phase 7): the admin console exposes platform
totals, the application funnel, a user directory with suspend/reactivate,
the company verification queue (approve/reject), a job moderation list
and an analytics view. Notifications are DB-backed with an unread badge
in the header; event hooks (application submitted, stage moves,
interview scheduled/feedback, company verified, payment confirmed) write
notifications without ever breaking the action that triggered them.
Smart job alerts (algorithm #5 delivery) fire when a job is published:
Express scores up to 100 newest active profiles and notifies the best
fits (score ≥ 70, top 20) — a down AI service just means no alerts.
Billing is a mock gateway: `POST /payments/checkout` creates a pending
payment, `POST /payments/webhook` (internal key) or the demo confirm
button activates a 30-day Pro subscription idempotently, and the free
plan caps concurrent published jobs at 10 (403 with an upgrade hint).

Hardening & quality (Phase 8): a full security review produced
`docs/security/README.md` (threat model, verified controls, dependency
audit posture) plus real fixes — framework errors (oversized/malformed
JSON) now surface as 413/400 instead of 500, the global rate limiter
runs before body parsing, the web app sends a security-header set incl.
a production CSP, and zod was migrated v3 → v4.6.7 (runtime advisory
fixed). `tests/security.test.ts` locks all of it in: helmet headers,
cookie flags, payload limits, error hygiene and both rate limiters
(`FORCE_RATE_LIMIT` opts tests back in). The algorithm evaluation
harness measures all five initial algorithms against a hand-labeled
dataset with frozen regression gates, and a seeded benchmark (1,600
jobs · 7,881 applications) shows every reviewed endpoint under 32 ms
p95 — see `docs/testing/`.

Compliance pass (§9 security / §10 AI-ML): resume uploads now get a
content-signature scan (magic-byte check per declared type — spoofed
files are deleted and rejected), the payment confirmation + plan
activation run in a single DB transaction (no paid-without-plan states),
the AI service gained two advisory moderation endpoints — rule-based
scam screening (`POST /ai/screen-job`) and pairwise duplicate detection
(`POST /ai/detect-duplicates`), both explainable, human-review-only and
internal-key-gated — and `tests/test_bias.py` locks in that scoring
schemas carry no protected personal attributes and that scores are
invariant to them. The evaluation harness now covers seven segments
(fraud screening and duplicate detection joined the original five),
regenerated in `docs/testing/algorithm-evaluation.md`.

## Database

UUID primary keys, foreign keys, indexes on searched fields, `created_at`
/ `updated_at` everywhere, soft deletion where audit history matters, and
status history stored as rows (never overwritten). See
`apps/api/src/database/README.md` for the migration workflow and
`docs/database/` for ER diagrams (Phase 1 deliverable).

Application lifecycle (enforced by `APPLICATION_STATUS_TRANSITIONS` in
`packages/shared-types`):

```
applied → under_review → shortlisted → interview_scheduled
        → interview_completed → hired | rejected
```

## Development roadmap

| Phase | Weeks  | Scope                                                    |
| ----- | ------ | -------------------------------------------------------- |
| 1     | 1–2    | Research, requirements, use-case + ER diagrams           |
| 2     | 3–4    | **Environment & scaffolding** ✓                         |
| 3     | 5–6    | **Auth: register/login, JWT, RBAC, protected routes** ✓ |
| 4     | 7–8    | **Core modules: profiles, companies, jobs, search** ✓   |
| 5     | 9–10   | **ATS: resumes, applications, pipeline, interviews** ✓ |
| 6     | 11–12  | **AI integration: matching, ranking, recommendations** ✓ |
| 7     | 13     | **Admin, notifications, analytics, subscriptions, payments** ✓ |
| 8     | 14–15  | **Testing, security review, performance, bug fixing** ✓ |

## Testing

```bash
npm run test -w @recruit/web     # component tests (Vitest + Testing Library)
npm run test -w @recruit/api     # API tests (Vitest + Supertest; needs Postgres —
                                 # auto-creates a recruitment_platform_test DB)
cd apps/ai-service && .venv/Scripts/python.exe -m pytest   # algorithm + API tests
```

Suite sizes: 189 API tests (including a dedicated security suite —
headers, cookies, payload limits, rate limiting), 3 web component tests
and 39 pytest tests. Details live in `docs/testing/`: the generated
algorithm evaluation (precision/recall/F1, NDCG@5 and MRR against a
hand-labeled dataset, each metric behind a frozen regression gate) and
the performance review (N+1/index audit plus a seeded benchmark).
Security controls and the dependency audit posture are documented in
`docs/security/`.

## Security notes

- bcrypt password hashing (cost 12), short-lived access tokens +
  rotating refresh tokens in httpOnly/Secure/SameSite cookies.
- Zod validation on every input; parameterized queries via Sequelize.
- Helmet, CORS allow-list, global + credential rate limiting (300 / 30
  per 15 min) — all enforced by `tests/security.test.ts`.
- Web security headers incl. a production CSP (`next.config.ts`); the
  full threat model and dependency audit posture live in
  `docs/security/README.md`.
- Role **and** resource-level authorization (e.g. only a company's
  members may view its applicants).
- Resume uploads restricted to PDF/DOC/DOCX ≤ 5 MB (multer size limit +
  MIME fileFilter; stored outside the web root, downloaded through an
  authenticated route).
- Secrets only in env vars; AI service never exposed publicly.

## License

MIT — see [LICENSE](LICENSE).
