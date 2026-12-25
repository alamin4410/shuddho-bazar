# শুদ্ধ বাজার (Shuddho Bazar)

বাংলাদেশি খাঁটি ও প্রাকৃতিক খাদ্যপণ্যের ফুল-স্ট্যাক ই-কমার্স ও ১০০% অ্যাডমিন-কন্ট্রোলড প্ল্যাটফর্ম (**React 19 + TypeScript + Tailwind CSS + Express/SQLite + Cloudflare Workers & D1**)।

---

## প্রজেক্ট স্ট্রাকচার (Repository Structure)

```text
shuddho-bazar/
├── .github/workflows/ci.yml  # GitHub Actions CI (Backend Tests + Frontend Build)
├── frontend/                 # React 19 + Vite + TypeScript + Tailwind CSS + /admin
├── backend/                  # লোকাল Node.js + Express + SQLite API ও লোড/ইন্টিগ্রেশন টেস্ট
├── worker/                   # Cloudflare Worker ফুল-স্ট্যাক এন্ট্রিপয়েন্ট (/api/* + D1 + Assets)
├── database/
│   ├── schema.sql            # SQLite ও Cloudflare D1 স্কিমা
│   ├── seed.mjs              # লোকাল SQLite সিডার
│   └── d1-seed.sql           # Cloudflare D1 রিমোট সিড SQL
├── wrangler.jsonc            # Cloudflare Workers + D1 + SPA Assets কনফিগারেশন
└── package.json              # রুট স্ক্রিপ্ট (dev, test, build, deploy)
```

---

## লোকাল সেটআপ (Local Development)

```bash
# ১. লোকাল ডাটাবেস সিড
npm run db:seed

# ২. ব্যাকএন্ড চালু (Port 5000)
npm run dev:backend

# ৩. ফ্রন্টএন্ড চালু (Port 5173)
npm run dev:frontend
```

---

## অ্যাডমিন প্যানেল (`/admin`)
- **URL:** `/admin`
- **ডিফল্ট ডেভ পাসওয়ার্ড:** `shuddho-admin-dev` (`.env` বা Cloudflare Secret `ADMIN_PASSWORD` / `ADMIN_API_KEY` দিয়ে পরিবর্তনযোগ্য)
- **সুবিধাসমূহ:** Dashboard Analytics, Products & Variants CRUD + Inline Category + Image Upload, Categories, Orders & Courier + Print Invoice, Coupons, Live CMS Editor, Media Gallery, Customer Inbox & Reviews, JSON Backup & Restore।

---

## Cloudflare Workers + D1 ডেপ্লয়মেন্ট (`*.workers.dev`)

```bash
npx wrangler d1 create shuddho-bazar-db
npx wrangler d1 execute shuddho-bazar-db --remote --file=database/schema.sql
npx wrangler d1 execute shuddho-bazar-db --remote --file=database/d1-seed.sql
npm run deploy
```

---

## টেস্ট স্যুট
```bash
npm test --prefix backend
node backend/tests/e2e-full-suite.mjs
node backend/tests/load-test-500.mjs
```
