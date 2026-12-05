# Feature folders

Feature-oriented logic that does not belong to a single page or generic component
lives here, organized by domain:

```
features/
├── auth/             # login/register forms, session handling
├── jobs/             # job cards, filters, search state
├── applications/     # application tracking UI
├── resumes/          # upload / resume builder
└── recommendations/  # AI recommendation widgets
```

Each folder exports its public surface from `index.ts`. Shared primitives stay in
`components/ui`, cross-cutting API calls stay in `services`.
