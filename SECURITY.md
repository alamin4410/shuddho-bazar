# Security Policy

## Supported Versions
| Version | Supported |
| ------- | --------- |
| `main` (v1.x) | Yes |

## Reporting a Vulnerability
Please **do not** open a public GitHub issue for security vulnerabilities, exposed credentials, or admin authentication bypasses.

## Production Secret Checklist
- Never commit `.env`, `.dev.vars`, or real credentials to Git.
- Local Express development reads secrets from root `.env` (see `.env.example`).
- Local `wrangler dev` reads secrets from `.dev.vars`.
- Production Express (`NODE_ENV=production`) fails closed if `ADMIN_TOKEN_SECRET` is missing or uses a default dev value.
- Production Cloudflare Workers deployments must configure secrets via Wrangler:
  - `npx wrangler secret put ADMIN_TOKEN_SECRET`
  - `npx wrangler secret put ADMIN_API_KEY` (optional, only if programmatic `X-Admin-Key` automation is needed)
- Contact: `hello@shuddhobazar.com`
