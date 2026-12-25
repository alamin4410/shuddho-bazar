# Changelog

All notable changes to **Shuddho Bazar (শুদ্ধ বাজার)** will be documented in this file.

## [1.0.0] - 2026-12-25
### Added
- Full-stack Bengali Organic Food E-Commerce storefront (`React 19 + Vite + Tailwind CSS + Framer Motion`).
- 27 curated organic products with variants, HD studio photography, search, filters, wishlist, cart, coupons (`SHUDDHO10`, `FREEDEL`), and 4-level Bangladesh cascading delivery selector (`Division -> District -> Upazila -> Union`).
- Customer Account Portal (`/account`) with live 4-step order tracking stepper, QR-verified printable invoices, 1-click reorder, and multi-address book.
- 100% Admin-Controlled CMS & Operations Panel (`/admin`) with 9 modules: Dashboard Analytics, Products & Variants CRUD + Inline Category + Image Upload, Categories, Orders & Courier Control, Coupons, Live CMS Editor, Media Gallery, Inbox & Reviews Moderation, and JSON Backup/Restore.
- High-concurrency SQLite backend (`WAL` mode + `busy_timeout`) verified at 500 concurrent users with 0 errors.
- Cloudflare Workers + Cloudflare D1 (`*.workers.dev`) full-stack edge deployment and GitHub Actions CI.
