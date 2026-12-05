# Setup scripts

## Windows (PowerShell)

From the repository root:

```powershell
.\scripts\setup.ps1
```

The script:

1. Checks prerequisites (Node ≥ 20, Python ≥ 3.10, Docker).
2. Installs npm workspace dependencies.
3. Creates `apps/ai-service/.venv` and installs Python requirements.
4. Copies each service's `.env.example` to `.env` / `.env.local` if missing.

After it finishes:

```powershell
docker compose up -d postgres          # start PostgreSQL
npm run db:migrate -w @recruit/api     # apply migrations
npm run db:seed -w @recruit/api        # seed the skills dictionary
npm run dev                            # web + api + ai together
```

## macOS / Linux

```bash
npm install
(cd apps/ai-service && python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
docker compose up -d postgres
npm run db:migrate -w @recruit/api
npm run db:seed -w @recruit/api
npm run dev
```
