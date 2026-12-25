# Security Policy

## Supported Versions
| Version | Supported |
| ------- | --------- |
| `main` (v1.x) | Yes |

## Reporting a Vulnerability
Please **do not** open a public GitHub issue for security vulnerabilities, exposed credentials, or admin authentication bypasses.

- Contact: `hello@shuddhobazar.com`
- Production deployments should always set strong custom `ADMIN_PASSWORD`, `ADMIN_API_KEY`, and `ADMIN_TOKEN_SECRET` via `.env` or `wrangler secret put`.
