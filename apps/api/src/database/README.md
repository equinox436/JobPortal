# Database layer (Sequelize + PostgreSQL)

## Layout

| Path                          | Purpose                                             |
| ----------------------------- | --------------------------------------------------- |
| `connection.ts`               | Single Sequelize instance (reads `DATABASE_URL`)    |
| `models/`                     | Sequelize models — registry in `models/index.ts`    |
| `migrations/`                 | Umzug migrations (`001-*.ts`, `002-*.ts`, ...)      |
| `seeders/`                    | Idempotent reference-data seeders                   |
| `umzug.ts`                    | Migration runner configuration                      |
| `run-migrations.ts`           | CLI: apply / roll back migrations                   |

## Workflow

```bash
cd apps/api
cp .env.example .env            # once — point at your Postgres
docker compose up -d postgres   # from the repo root
npm run db:migrate              # apply pending migrations
npm run db:seed                 # seed the skills dictionary
npm run db:migrate:undo         # roll back the last migration
```

## Conventions

- **UUID primary keys** on every table.
- **Foreign keys** for all relationships; indexes on frequently filtered columns.
- `created_at` / `updated_at` timestamps everywhere (Sequelize `underscored`).
- **Soft deletion** (`paranoid: true`) where audit history matters (users).
- Application status history is stored as rows — never overwrite past states.
- Payments and application transitions must run inside transactions.
