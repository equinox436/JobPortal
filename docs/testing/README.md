# Testing

How the project is tested, and where the detailed documents live.

## Test suites

| Suite | Command | Needs | Size |
| --- | --- | --- | --- |
| API (Vitest + Supertest) | `npm run test -w @recruit/api` | Postgres (`docker compose up -d postgres`; auto-creates `recruitment_platform_test`) | 189 tests |
| Web (Vitest + Testing Library) | `npm run test -w @recruit/web` | — | 3 tests |
| AI service (pytest) | `cd apps/ai-service && .venv/Scripts/python.exe -m pytest` | — | 39 tests |

`npm run typecheck` / `npm run lint` at the repo root cover every
workspace. The API suite includes `tests/security.test.ts` (headers,
cookie flags, payload limits, brute-force rate limiting — see
[../security/](../security/)). The pytest suite includes
`tests/test_bias.py` — scoring schemas must exclude protected personal
attributes and scores must be invariant when such attributes are passed.

## Algorithm evaluation

[algorithm-evaluation.md](algorithm-evaluation.md) measures the
algorithms against a hand-labeled dataset
(`apps/ai-service/app/evaluation/dataset.json`): precision/recall/F1 for
skill matching and match decisions, NDCG@5 / precision@3 / MRR /
hit-rate for ranking and recommendations, precision/recall/F1 for smart
job alerts, fraud screening and duplicate detection — each against a
frozen regression gate.

Regenerate after any algorithm change (the generator exits non-zero when
a gate fails, so it doubles as a CI check):

```bash
cd apps/ai-service
.venv/Scripts/python.exe -m app.evaluation.report
.venv/Scripts/python.exe -m pytest tests/test_evaluation.py -q
```

## Performance

[performance.md](performance.md) documents the Phase 8 pass: an N+1 /
index audit plus a seeded benchmark (1,600 jobs · 7,881 applications ·
2,500 notifications) — every reviewed endpoint p95 < 32 ms. Reproduce
with `npx tsx apps/api/scripts/benchmark.ts`.

## End-to-end / smoke

Each phase ships with a live smoke script (API health → journeys →
assertions) and a browser pass over every new surface; scripts live in
the session temp folder, e.g.
`C:\Users\ACER\AppData\Local\Temp\opencode\phase7-smoke.ps1`.
