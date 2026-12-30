# Shuddho Bazar — Engineering & Automatic Skill Routing Rules

## Language & Delivery
- Always reply to the user in Bengali (বাংলা) unless asked otherwise. Keep technical file paths, CLI commands, and identifiers in backticks.
- Practice `ponitail` and `principle-subtract-before-you-add`: make the smallest complete change that solves the root cause cleanly without speculative abstractions, wrappers, or dead code.

## Automatic Skill Activation Matrix (Mandatory)
Do NOT wait for the user to type a slash command (`/skill`). Before executing work in any category below, read the matching skill's `SKILL.md` under `D:\এজেন্টিক স্কিল\` (or active plugin skills) and follow its workflow:

| Trigger / Situation | Automatically Activate Skills | Purpose |
| :--- | :--- | :--- |
| Writing new code, refactoring, or bug-fixing | `ponitail`, `principle-subtract-before-you-add` | Subtract dead/redundant code first; keep diff minimal and edge-case safe |
| Auditing or cleaning unused files, exports, assets, or npm packages | `fallow`, `knip-deadcode`, `debloat` | Detect dead code/deps accurately, verify zero callers before deletion, re-run tests after each cut |
| Touching `.env`, `.dev.vars`, auth, tokens, seeds, gitignore, or committing/pushing | `secret-scanning`, `sharp-edges` | Scan diffs/files for leaked secrets & eliminate insecure default secrets or footgun configs |
| Modifying Cloudflare Worker (`apps/worker/src/`), Express API routes, input validation, headers, or deploying | `security-audit`, `security-and-hardening` | Enforce trust-boundary validation, STRIDE checks, auth/RBAC isolation, and fail-closed defaults |
| Static security/quality verification when SonarQube is configured | `sonar-analyze`, `sonar-list-issues` | Catch bugs, vulnerabilities, and leaked secrets via SonarQube |

## Project Safety Invariants
1. Never commit `.env`, `.dev.vars`, real API keys, default password hashes, or local SQLite database files (`*.db`, `*.db-wal`, `*.db-shm`).
2. Production Worker (`apps/worker/src/index.ts`) and Express (`NODE_ENV=production`) must remain fail-closed when strong `ADMIN_API_KEY` / `ADMIN_TOKEN_SECRET` are absent.
3. Run `npm --prefix apps/api test`, `npx --prefix apps/web tsc -p apps/web/tsconfig.app.json --noEmit --noUnusedLocals --noUnusedParameters`, and `npm --prefix apps/web run build` after code/asset cleanup before reporting completion.
