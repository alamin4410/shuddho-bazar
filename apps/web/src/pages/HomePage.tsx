import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Flame,
  Gift,
  Headphones,
  HeartPulse,
  LayoutGrid,
  Leaf,
  Nut,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  Tag,
  Truck,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "@/components/ProductCard";
import { HeroCarousel } from "@/components/HeroCarousel";
import { isValidEmail, toBengaliNumber } from "@/lib/utils";

const QUICK_FILTERS = [
  { id: "new", label: "নতুন পণ্য", icon: Tag },
  { id: "best", label: "সেরা বিক্রিত", icon: Star },
  { id: "sale", label: "বিশেষ ছাড়", icon: Tag },
] as const;

const ITEMS_PER_PAGE = 6;
const BESTSELLER_IDS = new Set([1058, 1271, 159, 155, 150, 145, 140, 1053]);

const CATEGORY_ICON_MAP: Record<string, React.ElementType> = {
  LayoutGrid,
  Droplets,
  Sprout,
  Sparkles,
  Leaf,
  Nut,
  Flame,
  HeartPulse,
};

const TRUST_ICONS = [ShieldCheck, Truck, Headphones, Gift];

export function HomePage() {
  const { applyCoupon, couponLoading, products, categories, siteSettings } = useStore();
  const dynamicCategories = useMemo(
    () => [
      { slug: "all", name: "সব পণ্য", icon: LayoutGrid },
      ...categories
        .filter((c) => c.active !== false)
        .map((c) => ({
          slug: c.slug,
          name: c.name,
          icon: CATEGORY_ICON_MAP[c.icon] || Leaf,
        })),
    ],
    [categories],
  );
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [quickFilter, setQuickFilter] = useState<"none" | "new" | "best" | "sale">("none");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [shelfOffset, setShelfOffset] = useState(0);
  const [offerEmail, setOfferEmail] = useState("");
  const [offerStatus, setOfferStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    for (const p of products) {
      for (const slug of p.category_slugs) {
        counts[slug] = (counts[slug] || 0) + 1;
      }
    }
    return counts;
  }, [products]);

  const isBestSeller = (p: (typeof products)[number]) =>
    p.is_bestseller !== undefined ? Boolean(p.is_bestseller) : BESTSELLER_IDS.has(p.id);

  const filteredProducts = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== "all" && !p.category_slugs.includes(selectedCategory)) {
        return false;
      }
      if (quickFilter === "sale" && !p.on_sale) return false;
      if (quickFilter === "best" && !isBestSeller(p)) return false;
      if (quickFilter === "new" && p.id < 140) return false;
      if (q) {
        const hay = `${p.name} ${p.origin} ${p.categories.join(" ")} ${p.category_slugs.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedCategory, quickFilter, searchInput, products]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const visibleProducts = filteredProducts.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const shelfPool = useMemo(() => {
    const best = products.filter((p) => isBestSeller(p));
    return best.length > 0 ? best : products.slice(0, 8);
  }, [products]);
  const visibleShelf = useMemo(() => {
    if (shelfPool.length === 0) return [];
    const list = [];
    const count = Math.min(4, shelfPool.length);
    for (let i = 0; i < count; i++) {
      list.push(shelfPool[(shelfOffset + i) % shelfPool.length]);
    }
    return list;
  }, [shelfOffset, shelfPool]);

  const handleCategorySelect = (slug: string) => {
    setSelectedCategory(slug);
    setQuickFilter("none");
    setPage(1);
  };

  const handleQuickFilter = (id: "new" | "best" | "sale") => {
    setQuickFilter((prev) => (prev === id ? "none" : id));
    setSelectedCategory("all");
    setPage(1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
  };

  const handleOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (couponLoading) return;
    const trimmed = offerEmail.trim();
    if (!isValidEmail(trimmed)) {
      setOfferStatus({
        ok: false,
        text: "অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@example.com)।",
      });
      return;
    }
    const promoCode = (siteSettings.promo?.couponCode || "SHUDDHO10").trim().toUpperCase();
    const res = await applyCoupon(promoCode);
    if (!res.ok) {
      setOfferStatus({
        ok: false,
        text: res.message || "কুপনটি সক্রিয় করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।",
      });
      return;
    }
    setOfferStatus({
      ok: true,
      text: `ধন্যবাদ! আপনার প্রথম অর্ডারের জন্য ${promoCode} কুপনটি সক্রিয় করা হয়েছে।`,
    });
    setOfferEmail("");
  };

  return (
    <div className="pb-16">
      {/* Diagonal-Cut Hero Section + 4-Card Trust Bar */}
      <section className="pb-10 pt-5 sm:pt-7">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid shadow-sm">
            <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
              <div className="flex flex-col items-center justify-center space-y-5 p-6 text-center sm:p-10 lg:col-span-5 lg:py-12 lg:pl-12 lg:pr-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-3.5 py-1 text-xs font-bold text-[#0D3326]">
                    <Leaf className="h-3.5 w-3.5" />
                    {siteSettings.hero.badge}
                  </span>
                </div>
                <h1 className="font-display text-3xl font-bold leading-[1.45] text-ink sm:text-4xl lg:text-[42px]">
                  {siteSettings.hero.title}
                </h1>
                <p className="text-base font-medium leading-relaxed text-ink-muted sm:text-lg">
                  {siteSettings.hero.subtitle}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Link
                    to="/shop"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-6 text-sm font-bold text-[#0D3326] hover:bg-[#B0D8CA] transition-colors"
                  >
                    <span>{siteSettings.hero.primaryCta}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/about"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-[#F3FAF7] px-6 text-sm font-semibold text-[#0D3326] hover:bg-[#DCECE7] transition-colors"
                  >
                    {siteSettings.hero.secondaryCta}
                  </Link>
                </div>
              </div>

              <div className="relative h-[240px] sm:h-[300px] lg:col-span-7 lg:h-[380px] overflow-hidden">
                <HeroCarousel />
              </div>
            </div>
          </div>

          {/* 4-Card Trust Bar Directly Below Hero */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {(siteSettings.trustBadges || []).slice(0, 4).map((tb, idx) => {
              const Icon = TRUST_ICONS[idx % TRUST_ICONS.length];
              return (
                <div
                  key={idx}
                  className="flex items-center gap-3.5 rounded-xl border border-[#19674D]/75 bg-mint-fine-grid px-4 py-4 shadow-sm sm:px-5"
                >
                  <Icon className="h-8 w-8 shrink-0 text-[#0D3326]" />
                  <div>
                    <h2 className="font-display text-sm font-bold text-ink sm:text-base">{tb.title}</h2>
                    <p className="text-xs text-ink-muted">{tb.subtitle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Rounded Catalog Panel ("Find What You Need") */}
      <section className="relative z-10 mx-auto mt-2 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#19674D]/75 bg-mint-fine-grid p-5 shadow-sm sm:p-8">
          {/* Panel Header + Inline Search */}
          <div className="mb-6 flex flex-col gap-4 border-b border-[#19674D]/25 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">
              আপনার প্রয়োজনীয় পণ্য খুঁজুন
            </h2>
            <form onSubmit={handleSearchSubmit} className="flex w-full max-w-md items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  type="text"
                  aria-label="ঘি, মধু, সরিষার তেল খুঁজুন"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setPage(1);
                  }}
                  placeholder="ঘি, মধু, সরিষার তেল খুঁজুন..."
                  className="min-h-[44px] w-full rounded-full border border-[#19674D]/75 bg-paper pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-[#072B1F] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-5 text-sm font-bold text-[#0D3326] hover:bg-[#B0D8CA] transition-colors"
              >
                খুঁজুন
              </button>
            </form>
          </div>

          {/* Sidebar + 3-Column Product Grid */}
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
            {/* Left Categories Sidebar */}
            <aside className="lg:col-span-3">
              <h3 className="mb-3 font-display text-sm font-bold text-ink">ক্যাটাগরি</h3>
              <ul className="space-y-1">
                {dynamicCategories.map((cat) => {
                  const Icon = cat.icon;
                  const active = selectedCategory === cat.slug && quickFilter === "none";
                  const count = categoryCounts[cat.slug] || 0;
                  return (
                    <li key={cat.slug}>
                      <button
                        type="button"
                        onClick={() => handleCategorySelect(cat.slug)}
                        className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors ${
                          active
                            ? "border-2 border-black bg-[#073123] font-bold text-white ring-2 ring-black/25 shadow-[0_6px_18px_rgba(0,0,0,0.32)]"
                            : "border border-transparent text-ink-muted hover:border-[#19674D]/40 hover:bg-[#CBE5DC] hover:text-[#072B1F]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{cat.name}</span>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                            active
                              ? "bg-white text-[#072B1F]"
                              : "bg-surface text-ink-muted"
                          }`}
                        >
                          {toBengaliNumber(count)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="my-5 border-t border-stone-border" />

              <ul className="space-y-1">
                {QUICK_FILTERS.map((f) => {
                  const Icon = f.icon;
                  const active = quickFilter === f.id;
                  return (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => handleQuickFilter(f.id)}
                        className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors ${
                          active
                            ? "border-2 border-black bg-[#073123] font-bold text-white ring-2 ring-black/25 shadow-[0_6px_18px_rgba(0,0,0,0.32)]"
                            : "border border-transparent text-ink-muted hover:border-[#19674D]/40 hover:bg-[#CBE5DC] hover:text-[#072B1F]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{f.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* Right 3-Column Product Grid + Pagination */}
            <div className="lg:col-span-9">
              {visibleProducts.length === 0 ? (
                <div className="rounded-2xl border border-stone-border bg-paper p-10 text-center">
                  <p className="font-display text-base font-semibold text-ink">
                    কোনো পণ্য পাওয়া যায়নি
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory("all");
                      setQuickFilter("none");
                      setSearchInput("");
                      setPage(1);
                    }}
                    className="mt-3 inline-flex min-h-[44px] items-center rounded-full bg-forest px-5 text-xs font-semibold text-white hover:bg-forest-dark transition-colors"
                  >
                    সব পণ্য দেখুন
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-border/80 pt-5">
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-sm font-medium text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>পূর্ববর্তী</span>
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setPage(num)}
                        className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                          safePage === num
                            ? "border-2 border-black bg-[#073123] font-bold text-white ring-2 ring-black/25 shadow-[0_4px_12px_rgba(0,0,0,0.28)]"
                            : "border border-transparent text-ink-muted hover:border-[#19674D]/40 hover:bg-[#CBE5DC] hover:text-[#072B1F]"
                        }`}
                      >
                        {toBengaliNumber(num)}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-sm font-medium text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                  >
                    <span>পরবর্তী</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* "You May Also Like" 4-Column Shelf */}
      <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-ink">
            আপনার আরও পছন্দ হতে পারে
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="পূর্ববর্তী পণ্য"
              onClick={() =>
                setShelfOffset((o) => (o - 1 + shelfPool.length) % shelfPool.length)
              }
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-[#EDF7F3] text-ink hover:bg-[#DCECE7] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="পরবর্তী পণ্য"
              onClick={() => setShelfOffset((o) => (o + 1) % shelfPool.length)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-[#EDF7F3] text-ink hover:bg-[#DCECE7] transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleShelf.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* First-Order 10% Off Banner (SHUDDHO10) */}
      <section className="mx-auto mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-[#19674D]/75 bg-mint-fine-grid p-6 text-[#0D3326] shadow-sm sm:p-10">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="hidden lg:col-span-2 lg:block">
              <div className="overflow-hidden rounded-2xl border border-[#19674D]/75 bg-white p-1.5 shadow-sm">
                <img
                  src={siteSettings.promo.image || "/images/hd/shuddho-honey.jpg"}
                  alt="প্রাকৃতিক মধু"
                  className="h-24 w-full rounded-xl object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-4">
              <h2 className="font-display text-2xl font-bold leading-snug text-[#0D3326] sm:text-3xl">
                {siteSettings.promo.title}
              </h2>
              <p className="mt-1.5 text-sm font-medium text-[#0D3326]/80">
                {siteSettings.promo.subtitle}
              </p>
            </div>

            <div className="lg:col-span-6">
              <form onSubmit={handleOfferSubmit} noValidate className="space-y-2.5">
                <div className="flex items-center rounded-full border border-[#19674D]/75 bg-white p-1.5 pl-4 shadow-sm">
                  <input
                    type="email"
                    aria-label="প্রথম অর্ডার অফারের ইমেইল"
                    value={offerEmail}
                    onChange={(e) => {
                      setOfferEmail(e.target.value);
                      if (offerStatus && !offerStatus.ok) setOfferStatus(null);
                    }}
                    placeholder="আপনার ইমেইল লিখুন"
                    className="min-h-[44px] min-w-0 flex-1 bg-transparent text-sm text-[#0D3326] placeholder:text-[#0D3326]/60 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={couponLoading}
                    aria-label="অফার গ্রহণ করুন"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] text-[#0D3326] hover:bg-[#B0D8CA] disabled:opacity-50 transition-colors"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
                {offerStatus && (
                  <p
                    role={offerStatus.ok ? "status" : "alert"}
                    className={`text-xs font-bold ${offerStatus.ok ? "text-[#0D3326]" : "text-red-700"}`}
                  >
                    {offerStatus.text}
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
