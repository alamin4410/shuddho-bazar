# Contributing to Shuddho Bazar

Thank you for your interest in improving **Shuddho Bazar**!

## Development Workflow
1. Fork the repository and create a feature branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies for both `apps/web/` and `apps/api/`:
   ```bash
   npm --prefix apps/api install
   npm --prefix apps/web install
   ```
3. Run tests and build checks before committing:
   ```bash
   npm run test:backend
   npm run build:frontend
   ```
4. Use clear Conventional Commit messages (`feat:`, `fix:`, `docs:`, `chore:`, `perf:`).
5. Open a Pull Request describing your changes and verification steps.
