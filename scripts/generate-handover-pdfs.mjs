import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const docsDir = path.join(rootDir, "docs");
const shotsDir = path.join(docsDir, "screenshots");
const fontsDir = path.join(rootDir, "apps", "web", "public", "fonts");

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Chrome or Edge executable not found for headless PDF generation.");
}

function toDataUri(filePath, mime) {
  return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
}

const fontRegular = toDataUri(path.join(fontsDir, "Bornomala-Regular.woff2"), "font/woff2");
const fontBold = toDataUri(path.join(fontsDir, "Bornomala-Bold.woff2"), "font/woff2");
const imgHome = toDataUri(path.join(shotsDir, "01-storefront-home.png"), "image/png");
const imgProduct = toDataUri(path.join(shotsDir, "02-product-detail.png"), "image/png");
const imgAdminDash = toDataUri(path.join(shotsDir, "03-admin-dashboard.png"), "image/png");
const imgAdminModal = toDataUri(path.join(shotsDir, "04-admin-product-modal.png"), "image/png");

const BASE_CSS = `
  @font-face {
    font-family: "Bornomala";
    src: url("${fontRegular}") format("woff2");
    font-weight: 400 500;
    font-display: swap;
  }
  @font-face {
    font-family: "Bornomala";
    src: url("${fontBold}") format("woff2");
    font-weight: 600 800;
    font-display: swap;
  }
  @page {
    size: A4;
    margin: 13mm 14mm;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Bornomala", "Nirmala UI", "Hind Siliguri", Arial, sans-serif;
    color: #0d3326;
    background: #ffffff;
    font-size: 10.5pt;
    line-height: 1.55;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .hero {
    background: linear-gradient(135deg, #0d3b2c 0%, #19674d 100%);
    color: #ffffff;
    border-radius: 14px;
    padding: 18px 22px;
    margin-bottom: 16px;
  }
  .hero-badge {
    display: inline-block;
    font-size: 8.5pt;
    font-weight: 700;
    background: rgba(255,255,255,0.16);
    border: 1px solid rgba(255,255,255,0.28);
    padding: 2px 10px;
    border-radius: 999px;
    margin-bottom: 6px;
  }
  .hero h1 {
    margin: 0 0 4px 0;
    font-size: 18pt;
    line-height: 1.25;
  }
  .hero p {
    margin: 0;
    font-size: 10pt;
    color: #dff3eb;
  }
  .meta-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 10px;
    font-size: 9pt;
    color: #eefaf5;
  }
  .meta-pill {
    background: rgba(0,0,0,0.2);
    padding: 3px 10px;
    border-radius: 6px;
  }
  h2 {
    font-size: 13pt;
    color: #0d3b2c;
    border-bottom: 2px solid #c9e5da;
    padding-bottom: 4px;
    margin: 16px 0 8px 0;
    break-after: avoid;
  }
  h3 {
    font-size: 11pt;
    color: #14533e;
    margin: 10px 0 5px 0;
    break-after: avoid;
  }
  p { margin: 4px 0 8px 0; }
  ul, ol { margin: 4px 0 10px 0; padding-left: 18px; }
  li { margin-bottom: 4px; }
  code {
    background: #eef7f3;
    border: 1px solid #cce5db;
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 9.2pt;
    color: #0d3b2c;
  }
  .card {
    background: #f6fbf9;
    border: 1px solid #c7e2d7;
    border-radius: 10px;
    padding: 12px 14px;
    margin-bottom: 12px;
    break-inside: avoid;
  }
  .card-warn {
    background: #fff6f5;
    border: 1px solid #f5b7b1;
    border-radius: 10px;
    padding: 12px 14px;
    margin-bottom: 12px;
    break-inside: avoid;
  }
  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    break-inside: avoid;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 12px 0;
    font-size: 9.6pt;
    break-inside: avoid;
  }
  th, td {
    border: 1px solid #cbe4da;
    padding: 7px 9px;
    text-align: left;
    vertical-align: top;
  }
  th {
    background: #0d3b2c;
    color: #ffffff;
    font-weight: 700;
  }
  tr:nth-child(even) td { background: #f8fcfa; }
  figure {
    margin: 8px 0 12px 0;
    padding: 8px;
    border: 1px solid #cce5db;
    border-radius: 10px;
    background: #fafdfb;
    break-inside: avoid;
  }
  figure img {
    width: 100%;
    height: auto;
    border-radius: 6px;
    border: 1px solid #dfeee8;
    display: block;
  }
  figcaption {
    font-size: 8.8pt;
    color: #2a4d40;
    margin-top: 6px;
    font-weight: 600;
  }
  .page-break { page-break-before: always; break-before: page; }
  .footer-note {
    margin-top: 14px;
    padding-top: 8px;
    border-top: 1px solid #d5ebe2;
    font-size: 8.6pt;
    color: #3a6354;
    text-align: center;
  }
`;

function renderManualHtml() {
  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>শুদ্ধ বাজার — ক্লায়েন্ট ব্যবহারবিধি ও অ্যাডমিন ম্যানুয়াল</title>
  <style>${BASE_CSS}</style>
</head>
<body>
  <div class="hero">
    <span class="hero-badge">Client Handover Manual</span>
    <h1>শুদ্ধ বাজার (Shuddho Bazar) — সম্পূর্ণ ব্যবহারবিধি</h1>
    <p>কোনো টেকনিক্যাল কোড ছাড়াই সহজে স্টোরফ্রন্ট, অর্ডার ও অ্যাডমিন প্যানেল পরিচালনার ধাপে ধাপে গাইড</p>
    <div class="meta-bar">
      <span class="meta-pill">স্টোরফ্রন্ট: https://shuddho-bazar.livebd.workers.dev</span>
      <span class="meta-pill">অ্যাডমিন প্যানেল: .../admin</span>
    </div>
  </div>

  <h2>১. প্রথমবার অ্যাডমিন প্যানেলে লগইন ও করণীয় ৫টি কাজ</h2>
  <div class="card">
    <p>ব্রাউজার থেকে <code>https://shuddho-bazar.livebd.workers.dev/admin</code> ঠিকানায় যান। লগইন ফর্মে আপনার <strong>Username</strong> (<code>admin</code> বা নির্ধারিত স্টাফ ইউজারনেম — ইমেইল নয়) ও <strong>Password</strong> লিখে প্রবেশ করুন।</p>
    <ol>
      <li><strong>পাসওয়ার্ড পরিবর্তন:</strong> লগইন করার সাথে সাথেই ওপরে বা সাইডবারে থাকা <strong>পাসওয়ার্ড পরিবর্তন</strong> বাটনে ক্লিক করে আপনার ব্যক্তিগত গোপন পাসওয়ার্ড সেট করুন।</li>
      <li><strong>আসল যোগাযোগ ও পেমেন্ট নম্বর বসানো:</strong> <code>CMS / সাইট এডিটর</code> ট্যাবে গিয়ে আপনার ব্যবসার আসল ফোন নম্বর, ইমেইল, ঠিকানা এবং বিকাশ ও নগদ নম্বর আপডেট করে <strong>Save</strong> দিন।</li>
      <li><strong>ডেলিভারি চার্জ ও কুপন যাচাই:</strong> ঢাকা (৳৬০), ঢাকার বাইরে (৳১২০), ফ্রি ডেলিভারি সীমা (৳১,৫০০) এবং সক্রিয় কুপনগুলো (<code>Coupons</code>) আপনার ব্যবসায়ের নিয়ম অনুযায়ী দেখে নিন।</li>
      <li><strong>স্টাফ ও রোল রিভিউ:</strong> <code>Staff &amp; Roles</code> ট্যাবে গিয়ে কেবল আপনার সক্রিয় টিম মেম্বারদের রাখুন; অপ্রয়োজনীয় ডেমো/পুরোনো অ্যাকাউন্ট থাকলে মুছে দিন।</li>
      <li><strong>টেস্ট অর্ডার রিসেট (প্রয়োজনে):</strong> পরীক্ষামূলক অর্ডার শেষে নতুনভাবে বিক্রি শুরু করতে <code>Backup &amp; Restore</code> ট্যাবের নিচে থাকা <strong>Danger Zone</strong> ব্যবহার করুন।</li>
    </ol>
  </div>

  <h2>২. কাস্টমার স্টোরফ্রন্ট কীভাবে কাজ করে</h2>
  <div class="grid-2">
    <figure>
      <img src="${imgHome}" alt="Storefront Home" />
      <figcaption>চিত্র ১: হোমপেজ — ক্যারোসেল, ক্যাটাগরি ফিল্টার ও দ্রুত কার্ট/অর্ডার বাটন</figcaption>
    </figure>
    <figure>
      <img src="${imgProduct}" alt="Product Detail" />
      <figcaption>চিত্র ২: পণ্যের বিস্তারিত — ওজন অনুযায়ী দাম ও গ্রাহক রিভিউ</figcaption>
    </figure>
  </div>
  <ul>
    <li><strong>পণ্য ও ভ্যারিয়েন্ট:</strong> ক্রেতারা ২৫০ গ্রাম, ৫০০ গ্রাম বা ১ কেজি বেছে নিলে দাম স্বয়ংক্রিয়ভাবে আপডেট হয়; কার্ড থেকে <code>কার্টে রাখুন</code> বা ১-ক্লিক <code>এখনই কিনুন</code> ব্যবহার করা যায়।</li>
    <li><strong>৪-ধাপের বাংলাদেশ চেকআউট (<code>/checkout</code>):</strong> বিভাগ → জেলা → থানা/উপজেলা → ইউনিয়ন সিলেক্ট করলে ঢাকা ও ঢাকার বাইরের ডেলিভারি চার্জ নিজে থেকেই হিসাব হয়। পেমেন্ট হিসেবে Cash on Delivery, bKash, Nagad ও Card সাপোর্ট রয়েছে।</li>
    <li><strong>অর্ডার ট্র্যাকিং ও বাংলা চালানপত্র (<code>/account</code>):</strong> ক্রেতা তার অর্ডার আইডি দিয়ে ৪-ধাপের লাইভ ট্র্যাকিং স্টেপার ও QR কোডযুক্ত বাংলা ইনভয়েস (Print/PDF) দেখতে পারবেন।</li>
  </ul>

  <div class="page-break"></div>

  <h2>৩. অ্যাডমিন কন্ট্রোল সেন্টার (<code>/admin</code>) মডিউলসমূহ</h2>
  <div class="grid-2">
    <figure>
      <img src="${imgAdminDash}" alt="Admin Dashboard" />
      <figcaption>চিত্র ৩: অ্যাডমিন ড্যাশবোর্ড — মোট বিক্রি, অর্ডার সামারি ও শীর্ষ বিক্রিত পণ্য</figcaption>
    </figure>
    <figure>
      <img src="${imgAdminModal}" alt="Admin Product Modal" />
      <figcaption>চিত্র ৪: পণ্য ও ভ্যারিয়েন্ট এডিটর + ইনলাইন নতুন ক্যাটাগরি</figcaption>
    </figure>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:26%">মডিউল / ট্যাব</th>
        <th>কী কী নিয়ন্ত্রণ করা যাবে</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Dashboard (ড্যাশবোর্ড)</strong></td>
        <td>মোট বিক্রি (Revenue), মোট ও পেন্ডিং অর্ডার, স্টক-আউট সতর্কতা, অপঠিত মেসেজ ও শীর্ষ বিক্রিত পণ্যের তালিকা।</td>
      </tr>
      <tr>
        <td><strong>Products &amp; Categories</strong></td>
        <td>নতুন পণ্য যোগ/এডিট, ওজন-ভ্যারিয়েন্ট মূল্য, ছবি আপলোড বা গ্যালারি বাছাই, মোডালের ভেতরেই <code>+ নতুন ক্যাটাগরি</code>, এবং ১-ক্লিক <code>In Stock</code> / <code>Best Seller</code> টগল।</td>
      </tr>
      <tr>
        <td><strong>Orders &amp; Courier</strong></td>
        <td>অর্ডার ফিল্টার/সার্চ, স্ট্যাটাস আপডেট (<code>প্রক্রিয়াধীন → পাঠানো হয়েছে → ডেলিভারি সম্পন্ন</code>), কুরিয়ার ও ট্র্যাকিং কোড সেট, ইনভয়েস প্রিন্ট এবং CSV এক্সপোর্ট।</td>
      </tr>
      <tr>
        <td><strong>Coupons &amp; CMS</strong></td>
        <td>নতুন শতাংশ বা ফ্রি-শিপিং কুপন তৈরি; কোড না ছুঁয়েই ব্র্যান্ড তথ্য, হিরো স্লাইডার, প্রোমো ব্যানার, বিকাশ/নগদ নম্বর ও ডেলিভারি চার্জ এডিট।</td>
      </tr>
      <tr>
        <td><strong>Media, Inbox &amp; Reviews</strong></td>
        <td>নতুন ছবি আপলোড ও URL কপি, কাস্টমার মেসেজ দেখা/পঠিত মার্ক করা, এবং ভেরিফাইড রিভিউ মডারেশন।</td>
      </tr>
      <tr>
        <td><strong>Staff &amp; Roles</strong></td>
        <td>৪টি রোল (<code>admin</code>, <code>manager</code>, <code>moderator</code>, <code>cashier</code>) অনুযায়ী নতুন স্টাফ তৈরি, সক্রিয়/নিষ্ক্রিয় করা ও রোল পরিবর্তন।</td>
      </tr>
    </tbody>
  </table>

  <div class="page-break"></div>

  <h2>৪. ব্যাকআপ, রিস্টোর ও অর্ডার রিসেট (Danger Zone)</h2>
  <div class="card">
    <h3>নিয়মিত JSON ব্যাকআপ নিন</h3>
    <p>প্রতি সপ্তাহে বা বড় পরিবর্তনের আগে <code>Backup &amp; Restore</code> ট্যাবে গিয়ে <strong>সম্পূর্ণ JSON ব্যাকআপ ডাউনলোড</strong> বাটনে ক্লিক করে ফাইলটি আপনার কম্পিউটারে সংরক্ষণ করুন। প্রয়োজনে এখান থেকেই ক্যাটাগরি, কুপন ও সাইট সেটিংস রিস্টোর করা যাবে।</p>
  </div>

  <div class="card-warn">
    <h3>Danger Zone — সব অর্ডার ও বিক্রির হিসাব রিসেট (শুধু Super Admin)</h3>
    <p>টেস্ট শেষে বা নতুনভাবে বিক্রি শুরু করার জন্য ড্যাশবোর্ডের মোট বিক্রি <code>৳০</code> ও অর্ডার <code>০টি</code> করতে চাইলে <code>Backup &amp; Restore</code> ট্যাবের নিচে লাল বক্সে থাকা <strong>সব অর্ডার ও বিক্রির হিসাব রিসেট করুন</strong> বাটন ব্যবহার করুন:</p>
    <ol>
      <li>রিসেট করার আগে অবশ্যই ওপরের বাটন থেকে একটি সম্পূর্ণ <strong>JSON ব্যাকআপ ডাউনলোড</strong> করে রাখবেন।</li>
      <li>নিশ্চিতকরণ বক্সে বড় হাতের <code>RESET</code> লিখুন এবং আপনার বর্তমান <strong>সুপার অ্যাডমিন পাসওয়ার্ড</strong> দিন।</li>
      <li>এতে শুধু অর্ডার, অর্ডার আইটেম ও ড্যাশবোর্ডের হিসাব রিসেট হবে — <strong>আপনার পণ্য, ক্যাটাগরি, কুপন, CMS সেটিংস, ছবি, রিভিউ ও স্টাফ অ্যাকাউন্ট একদম অক্ষত থাকবে।</strong></li>
    </ol>
  </div>

  <h2>৫. সচরাচর প্রশ্ন ও সমাধান (Troubleshooting)</h2>
  <div class="card">
    <ul>
      <li><strong>অ্যাডমিনে লগইন না হলে:</strong> ইউজারনেম ঘরে ইমেইল নয়, আপনার সঠিক <code>Username</code> (যেমন <code>admin</code>) লিখছেন কিনা নিশ্চিত করুন এবং ব্রাউজারে <code>Ctrl + Shift + R</code> দিয়ে রিফ্রেশ দিন।</li>
      <li><strong>স্টোরফ্রন্টে দাম বা ব্যানার বদলাতে:</strong> অ্যাডমিনের <code>Products</code> বা <code>CMS / সাইট এডিটর</code>-এ Save করার পর স্টোরফ্রন্ট একবার রিফ্রেশ দিলেই নতুন তথ্য দেখা যাবে।</li>
      <li><strong>টপ-বিক্রিত পণ্য বা ড্যাশবোর্ডের সংখ্যা আপডেট না হলে:</strong> টপ-ডান দিকের <strong>রিফ্রেশ</strong> বাটনে ক্লিক করুন; অর্ডার <code>বাতিল</code> করলে মোট বিক্রির হিসাব থেকে স্বয়ংক্রিয়ভাবে তা বাদ যাবে।</li>
    </ul>
  </div>

  <div class="footer-note">
    নিরাপত্তা নির্দেশিকা: এই ম্যানুয়ালে কোনো পাসওয়ার্ড বা গোপন কী অন্তর্ভুক্ত করা হয়নি। নিজের অ্যাডমিন পাসওয়ার্ড কারও সাথে শেয়ার করবেন না।
  </div>
</body>
</html>`;
}

function renderPresentationHtml() {
  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>শুদ্ধ বাজার — ক্লায়েন্ট প্রেজেন্টেশন ও সিস্টেম আর্কিটেকচার</title>
  <style>${BASE_CSS}</style>
</head>
<body>
  <div class="hero">
    <span class="hero-badge">Presentation &amp; Architecture Cheat Sheet</span>
    <h1>শুদ্ধ বাজার (Shuddho Bazar) — প্রজেক্ট সামারি ও আর্কিটেকচার</h1>
    <p>ক্লায়েন্ট মিটিং ও টেকনিক্যাল ওভারভিউর জন্য এক-নজরে পূর্ণাঙ্গ প্ল্যাটফর্ম গাইড</p>
    <div class="meta-bar">
      <span class="meta-pill">লাইভ সাইট: https://shuddho-bazar.livebd.workers.dev</span>
      <span class="meta-pill">স্ট্যাক: React 19 + TypeScript + Cloudflare Workers &amp; D1</span>
    </div>
  </div>

  <h2>১. সিস্টেম আর্কিটেকচার ও টেকনোলজি স্ট্যাক</h2>
  <div class="card" style="text-align:center;">
    <svg viewBox="0 0 760 155" width="100%" height="150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Architecture Diagram">
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#19674d" />
        </marker>
      </defs>
      <rect x="8" y="34" width="160" height="84" rx="10" fill="#ffffff" stroke="#19674d" stroke-width="2"/>
      <text x="88" y="64" text-anchor="middle" font-size="12" font-weight="700" fill="#0d3326">কাস্টমার / অ্যাডমিন ব্রাউজার</text>
      <text x="88" y="84" text-anchor="middle" font-size="10" fill="#2a4d40">React 19 + Tailwind CSS</text>
      <text x="88" y="100" text-anchor="middle" font-size="10" fill="#2a4d40">Open Graph SEO + PWA Ready</text>

      <line x1="168" y1="76" x2="218" y2="76" stroke="#19674d" stroke-width="2.2" marker-end="url(#arr)"/>

      <rect x="220" y="24" width="215" height="104" rx="12" fill="#0d3b2c"/>
      <text x="327" y="54" text-anchor="middle" font-size="12.5" font-weight="700" fill="#ffffff">Cloudflare Edge Worker</text>
      <text x="327" y="74" text-anchor="middle" font-size="10" fill="#cfece1">apps/worker/src/index.ts</text>
      <text x="327" y="92" text-anchor="middle" font-size="9.5" fill="#dff3eb">PBKDF2 Auth + 4-Role RBAC</text>
      <text x="327" y="109" text-anchor="middle" font-size="9.5" fill="#dff3eb">Rate Limiting + Security Headers</text>

      <line x1="435" y1="54" x2="495" y2="42" stroke="#19674d" stroke-width="2" marker-end="url(#arr)"/>
      <line x1="435" y1="98" x2="495" y2="110" stroke="#19674d" stroke-width="2" marker-end="url(#arr)"/>

      <rect x="497" y="12" width="250" height="58" rx="10" fill="#ffffff" stroke="#19674d" stroke-width="2"/>
      <text x="622" y="36" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0d3326">Static Frontend Assets (Edge CDN)</text>
      <text x="622" y="54" text-anchor="middle" font-size="9.5" fill="#2a4d40">Vite Bundle + robots.txt + sitemap.xml</text>

      <rect x="497" y="84" width="250" height="58" rx="10" fill="#ffffff" stroke="#19674d" stroke-width="2"/>
      <text x="622" y="108" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0d3326">Cloudflare D1 (SQLite Edge DB)</text>
      <text x="622" y="126" text-anchor="middle" font-size="9.5" fill="#2a4d40">Products, Orders, CMS, Reviews, Staff</text>
    </svg>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:24%">লেয়ার</th>
        <th style="width:36%">ব্যবহৃত প্রযুক্তি</th>
        <th>মূল সুবিধা</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Frontend (<code>apps/web</code>)</strong></td>
        <td>React 19, TypeScript, Vite 6, Tailwind CSS</td>
        <td>দ্রুত SPA নেভিগেশন, মোবাইল-ফার্স্ট রেসপন্সিভ UI, SEO মেটা ও বাংলা টাইপোগ্রাফি।</td>
      </tr>
      <tr>
        <td><strong>Edge API (<code>apps/worker</code>)</strong></td>
        <td>Cloudflare Workers + D1 SQLite</td>
        <td>গ্লোবাল Edge নেটওয়ার্কে লো-ল্যাটেন্সি (~৩০ ms) এবং সার্ভারের ঝামেলা ছাড়া স্কেলিং।</td>
      </tr>
      <tr>
        <td><strong>Local Dev (<code>apps/api</code>)</strong></td>
        <td>Node.js, Express, <code>node:sqlite</code> (WAL)</td>
        <td>লোকাল ডেভেলপমেন্ট, অফলাইন ব্যাকআপ/টেস্টিং ও অটোমেটেড QA প্যারিটি।</td>
      </tr>
      <tr>
        <td><strong>Security &amp; Auth</strong></td>
        <td>PBKDF2-SHA256, HMAC Tokens, RBAC</td>
        <td>সার্ভার-সাইড দাম/কুপন হিসাব, ৪-রোল পারমিশন, fail-closed সিক্রেট ও রেট-লিমিট।</td>
      </tr>
    </tbody>
  </table>

  <h2>২. ক্লায়েন্টের জন্য প্রধান ব্যবসায়িক সুবিধাসমূহ</h2>
  <div class="grid-2">
    <div class="card">
      <h3>১০০% নো-কোড নিয়ন্ত্রণ</h3>
      <p>কোনো ডেভেলপার ছাড়াই পণ্য, ভ্যারিয়েন্ট মূল্য, ছবি, কুপন, ডেলিভারি চার্জ ও বিকাশ/নগদ নম্বর অ্যাডমিন প্যানেল থেকে তাৎক্ষণিক পরিবর্তন করা যায়।</p>
    </div>
    <div class="card">
      <h3>বাংলাদেশ-উপযোগী চেকআউট</h3>
      <p>৮ বিভাগ → ৬৪ জেলা → উপজেলা → ইউনিয়ন ক্যাসকেডিং সিলেক্টর ও ঢাকা/বাইরের স্বয়ংক্রিয় ডেলিভারি ফি এবং ৪টি পেমেন্ট মেথড।</p>
    </div>
    <div class="card">
      <h3>QR ইনভয়েস ও ৪-ধাপের ট্র্যাকিং</h3>
      <p>প্রতিটি অর্ডারের জন্য অটোমেটিক QR-ভেরিফাইড বাংলা চালানপত্র ও Steadfast/Pathao/RedX কুরিয়ার ট্র্যাকিং সুবিধা।</p>
    </div>
    <div class="card">
      <h3>লোড ও নিরাপত্তা-পরীক্ষিত</h3>
      <p>২,০০০/২,০০০ কনকারেন্ট লোড টেস্ট (৫০০ Read/Order/Review/Contact), ১৬/১৬ ইন্টিগ্রিটি টেস্ট ও Edge ১০০/১০০ লোড টেস্ট পাস।</p>
    </div>
  </div>

  <h2>৩. ৫ মিনিটের লাইভ ডেমো ফ্লো (মিটিং স্ক্রিপ্ট)</h2>
  <div class="card">
    <ol>
      <li><strong>স্টোরফ্রন্ট ও স্পিড (১ মিনিট):</strong> লাইভ হোমপেজে ক্যারোসেল, ক্যাটাগরি ফিল্টার ও QuickView (<code>দ্রুত দেখুন</code>) দেখান।</li>
      <li><strong>অর্ডার ও QR চালানপত্র (১.৫ মিনিট):</strong> একটি পণ্য কার্টে নিয়ে <code>/checkout</code>-এ বিভাগ/জেলা সিলেক্ট করে অর্ডার সাবমিট করুন ও সাথে সাথেই QR বাংলা ইনভয়েস দেখান।</li>
      <li><strong>অ্যাডমিন প্যানেল ও লাইভ CMS (১.৫ মিনিট):</strong> <code>/admin</code>-এ ঢুকে একটি পণ্যের দাম বা CMS শিরোনাম সেভ করে হোমপেজে তাৎক্ষণিক আপডেট দেখান।</li>
      <li><strong>কুরিয়ার ট্র্যাকিং ও রোল কন্ট্রোল (১ মিনিট):</strong> অর্ডারের স্ট্যাটাস <code>পাঠানো হয়েছে</code> আপডেট করে <code>/account</code>-এ লাইভ ট্র্যাকিং ও <code>Staff &amp; Roles</code> / <code>Danger Zone</code> দেখান।</li>
    </ol>
  </div>

  <h2>৪. ক্লায়েন্ট মিটিংয়ের কমন প্রশ্নোত্তর (Q&amp;A)</h2>
  <table>
    <thead>
      <tr>
        <th style="width:36%">ক্লায়েন্টের সাধারণ প্রশ্ন</th>
        <th>সহজ উত্তর</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>কোড না জেনে কি সাইটের সব কিছু বদলাতে পারব?</strong></td>
        <td>হ্যাঁ, <code>/admin</code> প্যানেলের <strong>CMS / সাইট এডিটর</strong>, <strong>Products</strong> ও <strong>Coupons</strong> দিয়ে ছবি, দাম, ব্যানার, কুপন ও পেমেন্ট নম্বর সবই নিজে বদলানো যায়।</td>
      </tr>
      <tr>
        <td><strong>বিকাশ/নগদ নম্বর ও ডেলিভারি ফি কীভাবে সেট করব?</strong></td>
        <td><code>/admin</code> → <code>CMS / সাইট এডিটর</code>-এ গিয়ে আপনার আসল ফোন ও বিকাশ/নগদ নম্বর লিখে <code>Save</code> দিলেই লাইভ হয়ে যাবে।</td>
      </tr>
      <tr>
        <td><strong>টেস্ট অর্ডার মুছে নতুন করে হিসাব শুরু করা যাবে?</strong></td>
        <td>হ্যাঁ, শুধু Super Admin <code>Backup &amp; Restore</code> → <strong>Danger Zone</strong>-এ <code>RESET</code> ও নিজের পাসওয়ার্ড দিয়ে অর্ডার/বিক্রি <code>৳০</code> করতে পারবেন (পণ্য ও সেটিংস অক্ষত থাকবে)।</td>
      </tr>
      <tr>
        <td><strong>কর্মচারীদের আলাদা লগইন দেওয়া যাবে কি?</strong></td>
        <td>হ্যাঁ, <code>Staff &amp; Roles</code> থেকে <code>manager</code>, <code>moderator</code> ও <code>cashier</code> অ্যাকাউন্ট তৈরি করে সীমিত অ্যাক্সেস দেওয়া যায়।</td>
      </tr>
      <tr>
        <td><strong>ক্যাম্পেইন বা ঈদের ভিড়ে সাইট স্লো হবে?</strong></td>
        <td>সাইটটি Cloudflare Edge-এ চলে এবং একইসাথে ৫০০ কনকারেন্ট অর্ডার/ব্রাউজিং লোড টেস্টে ১০০% সফলভাবে উত্তীর্ণ হয়েছে।</td>
      </tr>
      <tr>
        <td><strong>নিজস্ব ডোমেইন যুক্ত করা যাবে?</strong></td>
        <td>হ্যাঁ, Cloudflare ড্যাশবোর্ড থেকে যেকোনো কাস্টম ডোমেইন (যেমন <code>.com</code> / <code>.com.bd</code>) যুক্ত করা যায়।</td>
      </tr>
    </tbody>
  </table>

  <div class="card">
    <h3>যাচাইকৃত কোয়ালিটি সামারি</h3>
    <p><strong>অটোমেটেড স্যুট:</strong> ১৬/১৬ ব্যাকএন্ড ইন্টিগ্রিটি/RBAC/রিসেট টেস্ট • ১০/১০ ফুল-স্ট্যাক E2E • ২,০০০/২,০০০ কনকারেন্ট লোড টেস্ট • স্ট্রিক্ট TypeScript বিল্ড • জিরো-হার্ডকোড সিক্রেট অডিট পাস।</p>
  </div>

  <div class="footer-note">
    নিরাপত্তা নোট: এই ডকুমেন্টে কোনো পাসওয়ার্ড বা প্রাইভেট API কী সংযুক্ত নেই। সব সংবেদনশীল সিক্রেট কেবল এনভায়রনমেন্ট/Cloudflare Secrets-এ সংরক্ষিত।
  </div>
</body>
</html>`;
}

function printHtmlToPdf(chromePath, html, outputPdfPath) {
  const tmpHtml = path.join(os.tmpdir(), `shuddho-pdf-${Date.now()}-${Math.random().toString(16).slice(2)}.html`);
  fs.writeFileSync(tmpHtml, html, "utf8");
  try {
    const res = spawnSync(
      chromePath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--no-pdf-header-footer",
        `--print-to-pdf=${outputPdfPath}`,
        pathToFileURL(tmpHtml).href,
      ],
      { encoding: "utf8" }
    );
    if (res.status !== 0 || !fs.existsSync(outputPdfPath)) {
      throw new Error(`Chrome PDF generation failed for ${outputPdfPath}: ${res.stderr || res.stdout}`);
    }
  } finally {
    try { fs.unlinkSync(tmpHtml); } catch { /* ignore */ }
  }
}

const chromePath = findChrome();
const manualPdf = path.join(docsDir, "Shuddho-Bazar-Client-Manual.pdf");
const presPdf = path.join(docsDir, "Shuddho-Bazar-Presentation-and-Architecture.pdf");

printHtmlToPdf(chromePath, renderManualHtml(), manualPdf);
printHtmlToPdf(chromePath, renderPresentationHtml(), presPdf);

console.log(`Generated: ${manualPdf} (${fs.statSync(manualPdf).size} bytes)`);
console.log(`Generated: ${presPdf} (${fs.statSync(presPdf).size} bytes)`);
