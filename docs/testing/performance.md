# Performance review

Phase 8 performance pass: static query review (N+1 / index audit) plus a
seeded benchmark of representative read endpoints.

## Methodology

`npx tsx apps/api/scripts/benchmark.ts` rebuilds the **test** database
with a realistic dataset, then times requests through the real Express
app in-process (3 warm-up + 30 measured iterations per endpoint, supertest
over a socket-less app — no HTTP/TLS overhead, so numbers are
DB + framework cost).

Seed volume:

| Table | Rows |
| --- | --- |
| skills | 60 |
| users | 431 (1 admin, 30 employers, 400 candidates) |
| companies | 30 (active) |
| jobs | 1,600 (1,500 published, spread over 60 days) |
| job_skills | 6,400 |
| applications | 7,881 (statuses across all 7 pipeline states) |
| notifications | 2,500 (600 on one user) |

## Results (Node 24, local PostgreSQL)

| Endpoint | p50 (ms) | p95 (ms) | max (ms) | mean (ms) |
| --- | --- | --- | --- | --- |
| Public job search (page 1) | 20.0 | 23.0 | 23.2 | 20.0 |
| Filtered search (q + skills + location) | 23.9 | 28.4 | 30.0 | 24.5 |
| Candidate applications (300 owned, hydrated) | 28.0 | 31.6 | 32.6 | 28.3 |
| Notifications (600 owned, unread count) | 8.5 | 9.4 | 10.3 | 8.6 |
| Admin dashboard (12 aggregate counts) | 16.8 | 18.8 | 20.0 | 17.0 |
| Admin job list (company include + counts) | 16.6 | 21.2 | 22.5 | 17.3 |

Every endpoint stays **under 32 ms p95** at this scale — an order of
magnitude below any interactive threshold. The heaviest endpoint is the
hydrated candidate application list (50 rows × job/company/candidate
joins), still p95 ≈ 32 ms.

## Static review findings

**N+1 queries: none found.** Every list/aggregation path batches:

- skills per job → `skillsByJobIds()` (one `IN` query + map)
- application counts per job (admin) → grouped `GROUP BY job_id`
- employer analytics → jobs, applications, interview count as three
  batched queries, funnel folded in memory
- recommendations → batched skill loading (Phase 6), single AI round-trip
- admin dashboard → 12 counts issued in parallel (`Promise.all`)

**Index ↔ query mapping (migrations 001–011):** every hot predicate/order
has a matching index — `jobs(status, published_at)` for the public
search + `ORDER BY published_at`, `jobs(company_id)` for employer lists,
`applications(job_id, candidate_id)` unique (one-per-job rule) plus
`(candidate_id)` and `(job_id, status)` for both list directions,
`notifications(user_id, created_at)` / `(user_id, read_at)` for the bell
and unread count, `subscriptions(status, current_period_end)` for lazy
expiry, `payments(company_id, created_at)` / `(reference)` unique for
history + webhook idempotency, `interviews(status, scheduled_at)` for the
scheduler scan. No missing index was found for an existing query.

**Known scaling notes (not yet actionable at this volume):**

- Title search uses `ILIKE '%…%'`, which cannot use a B-tree index; at
  ~10⁵+ jobs add a `pg_trgm` GIN index on `jobs.title` (requires the
  extension in a migration).
- The 12-count admin dashboard would become one materialized rollup
  query if platform-scale counts ever exceed ~100 ms.
- Rate limiting (300 req/15 min/IP globally, 30/15 min on credentials)
  and the 1 MB body cap bound request-driven load independent of query
  cost (see `docs/security/`).

## Reproduce

```bash
npx tsx apps/api/scripts/benchmark.ts   # needs Postgres (test DB is rebuilt)
```
