# @recruit/shared-config

Shared tooling configuration for workspace packages.

| Export            | Purpose                                                  |
| ----------------- | -------------------------------------------------------- |
| `@recruit/shared-config/eslint` | Base flat ESLint config for TypeScript (Node) workspaces |

The Next.js app uses `eslint-config-next` instead; the API and shared
packages use this base config plus workspace-specific rules.

Prettier formatting is configured once at the repository root via
`.prettierrc.json` — Prettier discovers it automatically from any
workspace, so no per-package config is needed.
