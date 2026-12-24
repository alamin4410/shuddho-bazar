import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Droplets,
  Flame,
  HeartPulse,
  LayoutGrid,
  Leaf,
  Nut,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Star,
  Tag,
  X,
} from "lucide-react";
import { PRODUCTS } from "@/data/products";
import { ProductCard } from "@/components/ProductCard";
import { formatBDT, toBengaliNumber } from "@/lib/utils";

const MAX_PRODUCT_PRICE =
  Math.ceil(Math.max(...PRODUCTS.map((p) => p.price), 2500) / 50) * 50;

const RATING_OPTIONS = [
  { value: 0, label: "সকল রেটিং" },
  { value: 4, label: "৪+ স্টার" },
  { value: 4.5, label: "৪.৫+ স্টার" },
];

const CATEGORY_ITEMS = [
  { slug: "all", label: "সব পণ্য", icon: LayoutGrid },
  { slug: "ghee", label: "খাঁটি ঘি", icon: Droplets },
  { slug: "oil", label: "ঘানি ভাঙা তেল", icon: Sprout },
  { slug: "honey", label: "প্রাকৃতিক মধু", icon: Sparkles },
  { slug: "dates", label: "খেজুর", icon: Leaf },
  { slug: "nuts", label: "বাদাম ও বীজ", icon: Nut },
  { slug: "herbs", label: "ভেষজ ও চা", icon: Leaf },
  { slug: "spices", label: "খাঁটি মসলা", icon: Flame },
  { slug: "wellness", label: "সুস্থতা", icon: HeartPulse },
];

type SortOption = "featured" | "price-asc" | "price-desc" | "rating";

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get("category") || "all";
  const urlQuery = searchParams.get("q") || "";
  const urlSale = searchParams.get("on_sale") === "true";

  const [searchText, setSearchText] = useState(urlQuery);
  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [onlySale, setOnlySale] = useState(urlSale);
  const [maxPrice, setMaxPrice] = useState<number>(MAX_PRODUCT_PRICE);
  const [minRating, setMinRating] = useState<number>(0);

  useEffect(() => {
    setSearchText(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    setOnlySale(urlSale);
  }, [urlSale]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: PRODUCTS.length };
    for (const p of PRODUCTS) {
      for (const slug of p.category_slugs) {
        counts[slug] = (counts[slug] || 0) + 1;
      }
    }
    return counts;
  }, []);

  const clearQueryParam = () => {
    if (searchParams.has("q")) {
      const next = new URLSearchParams(searchParams);
      next.delete("q");
      setSearchParams(next);
    }
  };

  const handleCategoryChange = (slug: string) => {
    const next = new URLSearchParams(searchParams);
    if (slug === "all") {
      next.delete("category");
      next.delete("on_sale");
      setOnlySale(false);
    } else {
      next.set("category", slug);
    }
    setSearchParams(next);
  };

  const handleToggleSale = () => {
    const nextVal = !onlySale;
    setOnlySale(nextVal);
    const next = new URLSearchParams(searchParams);
    if (nextVal) {
      next.set("on_sale", "true");
    } else {
      next.delete("on_sale");
    }
    setSearchParams(next);
  };

  const handleResetFilters = () => {
    setSearchText("");
    setOnlySale(false);
    setMaxPrice(MAX_PRODUCT_PRICE);
    setMinRating(0);
    setSortBy("featured");
    const next = new URLSearchParams(searchParams);
    next.delete("category");
    next.delete("q");
    next.delete("on_sale");
    setSearchParams(next);
  };

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    let list = PRODUCTS.filter((p) => {
      const matchesCat =
        activeCategory === "all" || p.category_slugs.includes(activeCategory);
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.origin.toLowerCase().includes(q) ||
        p.categories.some((c) => c.toLowerCase().includes(q)) ||
        p.category_slugs.some((s) => s.toLowerCase().includes(q));
      const matchesSale = !onlySale || p.on_sale;
      const matchesPrice = p.price <= maxPrice;
      const matchesRating = p.rating >= minRating;
      return matchesCat && matchesQuery && matchesSale && matchesPrice && matchesRating;
    });

    if (sortBy === "price-asc") {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === "price-desc") {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === "rating") {
      list = [...list].sort((a, b) => b.rating - a.rating);
    }
    return list;
  }, [activeCategory, searchText, sortBy, onlySale, maxPrice, minRating]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-[#19674D]/75 bg-mint-fine-grid p-5 shadow-sm sm:p-8">
        {/* Top Header + Search & Sort */}
        <div className="mb-6 flex flex-col gap-4 border-b border-[#19674D]/25 pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">সকল পণ্য</h1>
            <p className="mt-1 text-sm text-ink-muted">
              মোট {toBengaliNumber(filtered.length)}টি পণ্য পাওয়া গেছে
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="নাম বা উৎস দিয়ে খুঁজুন..."
                className="h-10 w-full rounded-full border border-[#19674D]/75 bg-paper pl-10 pr-8 text-sm text-ink placeholder:text-ink-muted focus:border-[#072B1F] focus:outline-none"
              />
              {searchText && (
                <button
                  type="button"
                  aria-label="অনুসন্ধান মুছুন"
                  onClick={() => {
                    setSearchText("");
                    clearQueryParam();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="relative inline-flex h-10 items-center gap-1.5 rounded-full border border-[#19674D]/75 bg-paper px-3.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-ink-muted" />
              <select
                aria-label="সাজানোর ধরন"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="cursor-pointer bg-transparent text-xs font-semibold text-ink focus:outline-none"
              >
                <option value="featured">নির্বাচিত ক্রম</option>
                <option value="price-asc">কম দাম থেকে বেশি</option>
                <option value="price-desc">বেশি দাম থেকে কম</option>
                <option value="rating">সেরা রেটিং</option>
              </select>
            </div>
          </div>
        </div>

        {/* Left Category Sidebar + Right Product Grid */}
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <h2 className="mb-3 font-display text-sm font-bold text-ink">ক্যাটাগরি</h2>
            <ul className="space-y-1">
              {CATEGORY_ITEMS.map((cat) => {
                const Icon = cat.icon;
                const active =
                  cat.slug === "all"
                    ? activeCategory === "all" && !onlySale
                    : activeCategory === cat.slug;
                const count = categoryCounts[cat.slug] || 0;
                return (
                  <li key={cat.slug}>
                    <button
                      type="button"
                      onClick={() => handleCategoryChange(cat.slug)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors ${
                        active
                          ? "border-2 border-black bg-[#073123] font-bold text-white ring-2 ring-black/25 shadow-[0_6px_18px_rgba(0,0,0,0.32)]"
                          : "border border-transparent text-ink-muted hover:border-[#19674D]/40 hover:bg-[#CBE5DC] hover:text-[#072B1F]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{cat.label}</span>
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          active ? "bg-white text-[#072B1F]" : "bg-surface text-ink-muted"
                        }`}
                      >
                        {toBengaliNumber(count)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="my-5 border-t border-[#19674D]/25" />

            <button
              type="button"
              onClick={handleToggleSale}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors ${
                onlySale
                  ? "border-2 border-black bg-[#073123] font-bold text-white ring-2 ring-black/25 shadow-[0_6px_18px_rgba(0,0,0,0.32)]"
                  : "border border-transparent text-ink-muted hover:border-[#19674D]/40 hover:bg-[#CBE5DC] hover:text-[#072B1F]"
              }`}
            >
              <Tag className="h-4 w-4 shrink-0" />
              <span>ছাড়কৃত পণ্য</span>
            </button>

            <div className="my-5 border-t border-[#19674D]/25" />

            {/* Price Range Filter */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor="shop-price-range" className="font-display text-sm font-bold text-ink">
                  সর্বোচ্চ মূল্য
                </label>
                <span className="rounded-full bg-[#C1E1D6] px-2.5 py-0.5 text-xs font-bold text-[#073123]">
                  {formatBDT(maxPrice)}
                </span>
              </div>
              <input
                id="shop-price-range"
                type="range"
                min={100}
                max={MAX_PRODUCT_PRICE}
                step={50}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full cursor-pointer accent-[#073123]"
              />
              <div className="flex justify-between text-[11px] font-medium text-ink-muted">
                <span>{formatBDT(100)}</span>
                <span>{formatBDT(MAX_PRODUCT_PRICE)}</span>
              </div>
            </div>

            <div className="my-5 border-t border-[#19674D]/25" />

            {/* Star Rating Filter */}
            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-ink">রেটিং</h3>
              <div className="space-y-1">
                {RATING_OPTIONS.map((opt) => {
                  const active = minRating === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMinRating(opt.value)}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors ${
                        active
                          ? "border-2 border-black bg-[#073123] font-bold text-white ring-2 ring-black/25 shadow-[0_6px_18px_rgba(0,0,0,0.32)]"
                          : "border border-transparent text-ink-muted hover:border-[#19674D]/40 hover:bg-[#CBE5DC] hover:text-[#072B1F]"
                      }`}
                    >
                      <Star
                        className={`h-4 w-4 shrink-0 ${
                          opt.value > 0 ? "fill-ochre text-ochre" : ""
                        }`}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {(onlySale || activeCategory !== "all" || searchText.trim() !== "" || maxPrice < MAX_PRODUCT_PRICE || minRating > 0) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 flex w-full items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-4 py-2 text-xs font-bold text-[#0D3326] hover:bg-[#B0D8CA] transition-colors"
              >
                সব ফিল্টার রিসেট করুন
              </button>
            )}
          </aside>

          <div className="lg:col-span-9">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#19674D]/75 bg-paper p-10 text-center">
                <p className="font-display text-lg font-semibold text-ink">
                  কোনো পণ্য পাওয়া যায়নি
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  অনুগ্রহ করে অন্য ক্যাটাগরি বা কীওয়ার্ড দিয়ে চেষ্টা করুন।
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-4 inline-flex h-9 items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-4 text-xs font-bold text-[#0D3326] hover:bg-[#B0D8CA] transition-colors"
                >
                  সব ফিল্টার রিসেট করুন
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
