# Local accounts and PostgreSQL implementation

Inspection (2026-11-28): React 19 + Vite, hash navigation, 19 C++ quests,
11 achievements, localStorage progress, no API/authentication/ORM/database.
GitHub Pages serves the current static build. C++ compilation/execution was
performed by browser Web Workers. The algorithm visualizers use bounded interpreters.

1. Preserve React, routes, all quests, simulators and collectibles. Add a small
   Express API and Drizzle + node-postgres. PostgreSQL is the only database engine.
2. Add relational migrations, constraints and repeatable catalog/demo seeds.
3. Implement Argon2id passwords, hashed opaque sessions in HttpOnly cookies,
   server validation, same-origin mutation protection and PostgreSQL rate limits.
4. Add registration/login, private profile editing and opt-in public profiles.
5. Move real C++ compilation/execution into a separate local WASM judge process.
   Persist queue/results, award XP transactionally only from the trusted worker.
   Keep visual tracing in the browser; never import legacy browser XP into accounts.
6. Exercise real local PostgreSQL, HTTP/authentication, privacy, concurrent awards,
   the C++ judge, seed repeatability, persistence, frontend and production build.
7. Only then compare cloud providers and document Vercel + a separate judge host.

No cloud account, database, API key or deployment is authorized by this task.
No push or deployment was performed. The former automatic Pages workflow was
changed to manual-only; a separate CI workflow tests the application without publishing.
Docker is not installed on this Mac; test with native local PostgreSQL and provide
Compose for reproducibility. Drizzle is lighter than introducing Prisma's generated
client into this JavaScript project; SQL migrations remain reviewable and portable.
