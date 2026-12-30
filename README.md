<div align="center">

# শুদ্ধ বাজার (Shuddho Bazar)

**Bangladeshi Organic Food E-Commerce Storefront & 100% Admin-Controlled RBAC Platform**

[![CI](https://github.com/alamin4410/shuddho-bazar/actions/workflows/ci.yml/badge.svg)](https://github.com/alamin4410/shuddho-bazar/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/alamin4410/shuddho-bazar?color=0D3B2C)](https://github.com/alamin4410/shuddho-bazar/releases/tag/v1.0.0)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&logoColor=white)](https://shuddho-bazar.livebd.workers.dev)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-0D3B2C.svg)](LICENSE)

[Live Storefront](https://shuddho-bazar.livebd.workers.dev) • [Live Admin Panel](https://shuddho-bazar.livebd.workers.dev/admin) • [Client Manual PDF](docs/Shuddho-Bazar-Client-Manual.pdf) • [Presentation & Architecture PDF](docs/Shuddho-Bazar-Presentation-and-Architecture.pdf) • [Changelog](CHANGELOG.md)

</div>

---

## Live Deployment

| Service | URL | Notes |
| :--- | :--- | :--- |
| **Storefront** | https://shuddho-bazar.livebd.workers.dev | React 19 SPA on Cloudflare Workers |
| **Admin Control Center** | https://shuddho-bazar.livebd.workers.dev/admin | Username / Password Auth + 4-Role RBAC |
| **Health API** | https://shuddho-bazar.livebd.workers.dev/api/health | Backed by Cloudflare D1 SQLite |

---

## Screenshots

### Storefront Home & Product Detail
| Storefront Home (`/`) | Product Detail & Variants (`/product/:id`) |
| :---: | :---: |
| ![Storefront Home](docs/screenshots/01-storefront-home.png) | ![Product Detail](docs/screenshots/02-product-detail.png) |

### Admin Control Center (`/admin`)
| Admin Dashboard Analytics | Product & Inline Category Modal |
| :---: | :---: |
| ![Admin Dashboard](docs/screenshots/03-admin-dashboard.png) | ![Admin Product Modal](docs/screenshots/04-admin-product-modal.png) |

---

## Architecture Overview

```mermaid
flowchart LR
    User["Customer / Staff Browser"] --> Worker["Cloudflare Worker (apps/worker/src/index.ts)"]
    Worker -->|Static SPA| Assets["React 19 + Vite (apps/web/dist)"]
    Worker -->|/api/* + PBKDF2 RBAC| D1["Cloudflare D1 SQLite (shuddho-bazar-db)"]
    LocalDev["Local Dev (Vite :5173)"] -->|/api/*| Express["Express API (:5050)"]
    Express --> SQLite["SQLite WAL (database/shuddho_bazar.db)"]
```

---

## Key Features

### Customer Storefront
- **27 Curated Organic Products** across 8+ dynamic categories (Ghee, Honey, Mustard Oil, Dates, Nuts, Tea/Herbs, Spices, Wellness).
- **4-Level Bangladesh Cascading Delivery Selector:** `Division (৮ বিভাগ) → District (৬৪ জেলা) → Upazila/Thana → Union`.
- **Smart Cart, Wishlist & Coupons:** Instant cart badge updates, dynamic coupons (`SHUDDHO10` 10% off, `FREEDEL` free shipping), bKash/Nagad/COD/Card checkout.
- **Account & Live Order Tracking (`/account`):** 4-step visual tracking stepper, QR-verified printable Bengali invoices, 1-click reorder, and multi-address book.
- **Customer Reviews:** Real-time rating & review submission on product detail pages.

### 100% Admin-Controlled RBAC Panel (`/admin`)
- **Role-Based Access Control (RBAC):** Supports 4 distinct roles enforced across both Express/SQLite and Cloudflare Workers/D1:
  - **`admin`:** Full access across all 10 modules including **Staff Management** and **JSON Backup/Restore**.
  - **`manager`:** Products, Categories, Orders, Coupons, Live CMS, Media, and Inbox/Reviews.
  - **`moderator`:** Dashboard, Contact Inbox & Product Reviews moderation, and Media Library.
  - **`cashier`:** Dashboard, Orders & Courier/Tracking updates, Printable Invoices, CSV export, and read-only Coupons.
- **Staff Accounts & Self-Service Password Change:** Username/Password authentication (PBKDF2-SHA256), `admin`-only Staff Add/Edit/Disable/Remove with last-admin protection, and **Change Password** modal for all 4 roles.
- **Dashboard Analytics:** Live revenue, order status distribution, stock alerts, and top-selling products.
- **Products & Variants Manager:** Full CRUD, inline `+ নতুন ক্যাটাগরি` creation inside modal, direct image upload, gallery picker, multi-image support, variant pricing, and 1-click `In Stock` / `Best Seller` toggles.
- **Orders & Courier Control:** Filter/search orders, update status & courier tracking (`Steadfast`, `Pathao`, `RedX`), print invoices, and export CSV.
- **Live Site CMS:** Edit brand info, hero banner/carousel slides, 4 trust badges, promo banner, delivery fees, bKash/Nagad merchant numbers, and About page content without touching code.
- **Media, Inbox, Reviews & Backup:** Upload images, moderate reviews, manage contact messages, and export/restore full JSON backups.

---

## Repository Structure

```text
shuddho-bazar/
├── .github/
│   ├── ISSUE_TEMPLATE/       # Bug report & feature request templates
│   ├── workflows/ci.yml      # GitHub Actions CI (Backend Tests + Frontend Build)
│   └── PULL_REQUEST_TEMPLATE.md
├── docs/
│   ├── Shuddho-Bazar-Client-Manual.pdf                # Client Handover Manual PDF
│   ├── Shuddho-Bazar-Presentation-and-Architecture.pdf # Presentation & Architecture PDF
│   ├── screenshots/          # Storefront & Admin Panel screenshots
│   ├── user-guide/README.md  # Step-by-step User & Admin Control Manual
│   └── presentation/README.md # Client Sales & Showcase Presentation Deck
├── apps/
│   ├── web/                  # React 19 + Vite + TypeScript + Tailwind CSS + /admin
│   ├── api/                  # Local Node.js + Express + SQLite (WAL) API
│   └── worker/               # Cloudflare Worker full-stack entrypoint (/api/* + D1 + Assets)
├── tests/                    # Unit, E2E & 500-concurrent load test suites
├── scripts/                  # Admin password reset & handover automation scripts
├── database/                 # SQLite/D1 schema.sql, migration-001-rbac.sql, seed.mjs, d1-seed.sql
├── wrangler.jsonc            # Cloudflare Workers + D1 + SPA Assets config
├── .editorconfig
├── .env.example
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
├── SECURITY.md
└── package.json
```

---

## Local Development Setup

```bash
# 1. Seed local SQLite database
npm run db:seed

# 2. Install & start backend API (Port 5050)
cd apps/api && npm install && npm run dev

# 3. Install & start frontend app (Port 5173)
cd apps/web && npm install && npm run dev
```

### Environment Variables (`.env`)
| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `5050` | Express API port |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed frontend origins |
| `ADMIN_INITIAL_PASSWORD` | *(seeded locally)* | Initial password for bootstrap `admin` user when `admin_users` is empty |
| `ADMIN_API_KEY` | *(optional)* | Programmatic `X-Admin-Key` header secret for CI/API automation |
| `ADMIN_TOKEN_SECRET` | *(secret)* | HMAC-SHA256 signing secret for staff Bearer tokens |

---

## Testing & Load Verification

```bash
# Unit, RBAC & API Integrity Tests
npm run test:backend

# Full-Stack End-to-End Verification
node tests/e2e-full-suite.mjs

# 500-Concurrent-User Load Test (Reads, Orders, Reviews, Contact)
node tests/load-test-500.mjs
```

---

## Cloudflare Workers + D1 Deployment

```bash
npx wrangler d1 create shuddho-bazar-db
npx wrangler d1 execute shuddho-bazar-db --remote --file=database/schema.sql
npx wrangler d1 execute shuddho-bazar-db --remote --file=database/d1-seed.sql
# Or for existing D1 databases upgrading to RBAC:
npx wrangler d1 execute shuddho-bazar-db --remote --file=database/migration-001-rbac.sql
npm run deploy
```

> **Production Security:** Set a strong `ADMIN_TOKEN_SECRET` on Cloudflare Workers and update your admin password immediately from `/admin` → **পাসওয়ার্ড পরিবর্তন**:
> ```bash
> npx wrangler secret put ADMIN_TOKEN_SECRET
> ```
