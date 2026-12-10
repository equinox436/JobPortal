# Security review

Threat model, implemented controls, findings, and the dependency-audit
posture for the recruitment platform. Reviewed as part of Phase 8
(testing, security review, performance, bug fixing).

## Threat model (summary)

| Asset | Adversary | Goal |
| --- | --- | --- |
| Accounts (candidates, employers, admins) | external attacker | credential stuffing, token theft, privilege escalation |
| Applicant data (resumes, emails, phones) | authenticated outsider | IDOR / horizontal escalation, data scraping |
| Payments & subscriptions | attacker / rogue gateway | forged confirmations, refund abuse |
| Platform availability | any client | resource exhaustion (payload floods, brute force, expensive queries) |
| Hiring outcomes | over-reliance on scores | automated verdicts without human review |

Trust boundaries: browser → Next.js (web) → Express (`/api/v1`) →
FastAPI (AI service, **internal only**, `X-Internal-API-Key`); payment
gateway → webhook (`X-Internal-API-Key`).

## Controls (verified in code)

**Authentication & sessions**

- bcrypt cost 12; login failures return a generic 401 and compare
  against a real dummy hash (no user-enumeration timing oracle).
- JWT access (15 min) + rotating refresh (7 d) in `httpOnly`,
  `SameSite=Lax` cookies, `Secure` in production; refresh scoped to
  `/api/v1/auth`. Rotation is replay-aware (revoked-token detection).
- No admin self-registration; suspended accounts cannot log in (403).

**Authorization**

- Role guard on every mutating route (`requireRole`), plus
  **resource-level** checks in services (company ownership, application
  viewer rules). Non-privileged viewers of hidden resources receive 404 —
  existence is treated as a secret.
- Admin user rows never serialize `passwordHash`.

**Input & output**

- Zod validation on every body/query/params (`validate` middleware).
  **Phase 8: migrated zod v3 → v4.6.7** (fixes GHSA-mrhx-c7xc-m3w5,
  memory exhaustion on oversized collections; also bounded in practice
  by the 1 MB body limit below).
- Sequelize parameterizes all queries (no string-built SQL).
- `express.json({ limit: '1mb' })` bounds request bodies; **Phase 8:
  rate limiting now runs *before* body parsing** so abusive payloads are
  throttled before being read.
- **Phase 8 fix:** framework errors (body-parser 413/400) were rendered
  as `500 Internal server error`; the error handler now honors their
  real status with safe generic messages (`error-handler.ts`), covered by
  `tests/security.test.ts`.

**Rate limiting (express-rate-limit)**

- Global: 300 req / 15 min per IP on `/api` (standard draft-6 headers).
- Credential endpoints (`/auth/register`, `/auth/login`): 30 / 15 min.
- Tests skip limiters by default; the security suite opts in via
  `FORCE_RATE_LIMIT=true` and asserts both limiters actually trip.

**Transport & headers**

- API: helmet (CSP, HSTS, nosniff, frame-options `SAMEORIGIN`,
  `Referrer-Policy: no-referrer`, COOP/CORP, …).
- **Phase 8: Next.js security headers** (`apps/web/next.config.ts`):
  `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`, HSTS, and a production-only CSP
  (`default-src 'self'`; `script-src 'self' 'unsafe-inline'` because Next
  inlines its flight payload — nonce/middleware CSP is the upgrade path).
- CORS allow-list from config with `credentials: true`.

**File uploads (resumes)**

- ≤ 5 MB, PDF/DOC/DOCX only (MIME whitelist → extension derived from the
  whitelist, never from the client filename), stored as
  `randomUUID()` names outside the web root, served only through an
  authenticated ownership-checked route; download filenames are header-
  sanitized (quotes/CR-LF/non-ASCII stripped).
- **Content-signature scan**: on save the first bytes must match the
  declared type (PDF `%PDF-`, legacy DOC `D0CF11E0A1B11AE1`, DOCX/ZIP
  `PK\x03\x04` within the first 1 KB). A mismatched file is deleted and
  rejected with 400 — a `.pdf` extension with executable bytes never
  lands on disk or in the DB (asserted in `resumes.test.ts`).

**Errors & logging**

- Central error handler: deliberate `AppError`s keep their message;
  unexpected errors render a generic envelope — stack traces and SQL
  never reach clients (asserted in tests).

**AI service & webhooks**

- Not publicly routed; Express is the only caller; every internal call
  carries `X-Internal-API-Key` (5 s timeout, fail-closed to 503).
  Payment webhook authenticates the same way (401 otherwise) and the
  confirmation is idempotent (conditional update + unique reference).
- **Payment state is transactional**: the idempotent payment update and
  the plan activation (`activatePlan`) run inside a single Sequelize
  transaction — a crash between them can never leave a company paid
  without its plan, or a plan without the payment record.
- **Moderation endpoints** (`POST /ai/screen-job`,
  `POST /ai/detect-duplicates`) give moderators rule-based scam flags
  and pairwise duplicate scores. Both are internal-key-only, return
  explainable evidence, and are advisory: flags route to human review
  and never auto-reject or auto-merge anything.

**Secrets**

- Env-only; JWT secret minimum length enforced at boot; both `.env`
  files share `INTERNAL_API_KEY` (must match).

## Dependency audit posture (`npm audit`)

7 advisories remain (4 moderate, 1 high, 2 critical). **None are
fixable without breaking majors** (`audit fix --force` would install
next@16 / vitest@5 / sequelize@3 — a downgrade). Each was reviewed:

| Package | Severity | Shipped? | Why it is acceptable today | Upgrade path |
| --- | --- | --- | --- | --- |
| `postcss` (bundled in `next`) | high | build-time only | All four advisories require attacker-controlled CSS inputs (stringify XSS, `sourceMappingURL` file reads). Our build processes only first-party Tailwind/source CSS — no user- or request-supplied CSS ever reaches postcss. | `next@16` major (scheduled) |
| `uuid` (via `sequelize`) | moderate | yes (runtime) | Only the v3/v5/v6 "caller-provided buffer" path is affected. Sequelize exclusively calls `v4()` with **no arguments**; app code uses `crypto.randomUUID()`. The vulnerable path is never reachable. An `overrides: uuid@^11` fix was attempted but npm 11.13 does not apply it inside this workspace (verified: works in a bare project, silently ignored here), leaving uuid uninstalled entirely — reverted. | sequelize releasing a `uuid ≥ 11.1.1` dep, or npm fix |
| `tinypool` | critical | no (dev/test) | Worker-pool prototype pollution inside the **test runner**; requires already controlling test-worker options — i.e. code execution on the dev machine. Never bundled or deployed. | `vitest@5` major (scheduled with test-run upgrade) |
| `@vitest/mocker` | moderate | no (dev/test) | Path traversal / mock-registration injection in Vitest's dev server — local-tooling attack surface, not part of any shipped artifact. | `vitest@5` major |

`zod` (high, **runtime-validating untrusted input**) was **fixed in
Phase 8** by migrating to zod v4.6.7 — one schema change
(`errorMap` → string param) and the full 189-test API suite passed.

## Phase 8 review findings (fixed)

1. **Error-handler status bug** — oversized/malformed JSON returned 500
   with an "Internal server error" message; now 413/400 with safe copy.
2. **Rate-limit ordering** — global limiter ran after body parsing;
   moved ahead of it.
3. **No web security headers** — added via `next.config.ts` (incl.
   production CSP).
4. **zod v3 advisory** — migrated to v4.6.7.
5. **Untestable rate limiting** — limiters were unobservable in tests;
   added the `FORCE_RATE_LIMIT` opt-in and a 10-test security suite
   (headers, cookies, payload limits, error hygiene, both limiters).

## Known limitations / next steps

- `next@16` and `vitest@5` majors (closes the remaining build-time and
  dev-only advisories).
- CSP still needs `'unsafe-inline'` for scripts until a nonce-based
  middleware CSP is added.
- Account lockout after N failed logins (rate limiting currently bounds
  brute force per IP; distributed IPs would want per-account backoff).
- HSTS is sent unconditionally (browsers ignore it over plain http) —
  enable `includeSubDomains`-style policies only behind real TLS in
  deployment.
- Single-reviewer dependency review; consider `npm audit --production`
  in CI once a pipeline exists.
