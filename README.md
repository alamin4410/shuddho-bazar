# শুদ্ধ বাজার (Shuddho Bazar)

বাংলাদেশি খাঁটি ও প্রাকৃতিক খাদ্যপণ্যের ফুল-স্ট্যাক ই-কমার্স প্ল্যাটফর্ম (**React + TypeScript + Tailwind CSS + Express + SQLite**)।

---

## প্রজেক্ট স্ট্রাকচার (Repository Structure)

```text
shuddho-bazar/
├── frontend/                 # React + Vite + TypeScript + Tailwind CSS + shadcn/ui
│   ├── public/images/        # ১৬০০px HD প্রোডাক্ট ফটোগ্রাফি ও অ্যাসেট
│   └── src/
│       ├── components/       # Header, Footer, HeroCarousel, ProductCard, CartSheet, InvoiceDialog
│       ├── context/          # StoreContext (Cart, Wishlist, Coupons, Orders)
│       ├── data/             # ২৭টি পণ্যের ক্যাটালগ ও ভ্যারিয়েন্ট
│       └── pages/            # Home, Shop, ProductDetail, Wishlist, Cart, Checkout, Account, About, Contact
├── backend/                  # Node.js + Express REST API
│   └── src/
│       ├── db/               # SQLite ডাটাবেস কানেকশন (node:sqlite)
│       ├── routes/           # /api/products, /api/orders, /api/coupons, /api/contact
│       └── server.js         # Express অ্যাপ এন্ট্রিপয়েন্ট
├── database/                 # SQLite স্কিমা ও সিড স্ক্রিপ্ট
│   ├── schema.sql            # products, product_variants, orders, order_items, coupons, contact_messages
│   ├── seed.mjs              # ২৭টি পণ্য, কুপন ও স্যাম্পল অর্ডার (ORD-1042) সিডার
│   └── shuddho_bazar.db      # SQLite ডাটাবেস ফাইল
├── .env.example
├── .gitignore
└── package.json
```

---

## কীভাবে চালাবেন (Local Setup)

### ১. ডেটাবেস সিড করুন (SQLite)
```bash
npm run db:seed
```

### ২. ব্যাকএন্ড API সার্ভার চালু করুন (Port `5000`)
```bash
cd backend && npm install && npm run dev
```

### ৩. ফ্রন্টএন্ড অ্যাপ চালু করুন (Port `5173`)
```bash
cd frontend && npm install && npm run dev
```

---

## API এন্ডপয়েন্টসমূহ (Backend)
- `GET /api/health` — সার্ভার ও ডেটাবেস স্ট্যাটাস
- `GET /api/products` — সব পণ্য ও ভ্যারিয়েন্ট (ক্যাটাগরি ও সার্চ ফিল্টারসহ)
- `GET /api/products/:id` — নির্দিষ্ট পণ্যের বিস্তারিত
- `GET /api/orders/:id` — অর্ডার ট্র্যাকিং (যেমন: `ORD-1042`)
- `POST /api/orders` — নতুন অর্ডার সেভ করা
- `POST /api/coupons/validate` — কুপন যাচাই (`SHUDDHO10`, `FREEDEL`)
- `POST /api/contact` — যোগাযোগ ফর্মের মেসেজ সেভ করা

---

## ডেমো কুপন ও ট্র্যাকিং কোড
- **`SHUDDHO10`** — ১০% ডিসকাউন্ট
- **`FREEDEL`** — ফ্রি ডেলিভারি
- **`ORD-1042`** — প্রি-সিডেড অর্ডার ট্র্যাকিং ডেমো
