import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Heart, Menu, Search, ShoppingBag, Sprout, User, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";
import { Input } from "@/components/ui/Input";

const NAV_LINKS = [
  { to: "/", label: "হোম" },
  { to: "/shop", label: "সকল পণ্য" },
  { to: "/about", label: "আমাদের কথা" },
  { to: "/contact", label: "যোগাযোগ" },
];

export function Header() {
  const { cartCount, wishlist, setIsCartOpen, products, siteSettings } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.origin.toLowerCase().includes(q) ||
        p.categories.some((c) => c.toLowerCase().includes(q)) ||
        p.category_slugs.some((s) => s.toLowerCase().includes(q)),
    ).slice(0, 5);
  }, [query, products]);

  // Close search & mobile menu on route navigation
  useEffect(() => {
    setSearchOpen(false);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  // Focus input when search bar opens
  useEffect(() => {
    if (searchOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [searchOpen]);

  // Close search on Escape or outside click
  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [searchOpen]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop");
    setSearchOpen(false);
    setMobileOpen(false);
  };

  return (
    <header
      ref={searchContainerRef}
      className="sticky top-0 z-40 border-b-2 border-[#2A8C6A] bg-[#0D3B2C]/95 text-[#F2FAF7] shadow-[0_4px_20px_rgba(7,38,28,0.18)] backdrop-blur-sm no-print"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-1 px-1.5 min-[400px]:gap-2 min-[400px]:px-3 sm:gap-4 sm:px-6 lg:px-8">
        {/* Left: Mobile Menu + Brand */}
        <div className="flex min-w-0 shrink-0 items-center gap-1 min-[400px]:gap-2 sm:gap-3">
          <button
            type="button"
            aria-label="মেনু খুলুন"
            aria-expanded={mobileOpen}
            onClick={() => {
              setMobileOpen((v) => !v);
              setSearchOpen(false);
            }}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md border border-[#3FA882]/60 bg-[#175742] text-[#F2FAF7] hover:bg-[#1E6D52] lg:hidden transition-colors"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 sm:gap-2.5">
            <span className="hidden min-[420px]:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E2F1EC] text-[#0D3B2C] sm:h-9 sm:w-9">
              <Sprout className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <span className="whitespace-nowrap font-display text-[15px] min-[400px]:text-lg font-bold tracking-tight text-[#F2FAF7] sm:text-xl">
              {siteSettings.brand.name}
            </span>
          </Link>
        </div>

        {/* Center: 4 Clean Nav Links */}
        <nav className="hidden items-center gap-4 lg:flex xl:gap-8" aria-label="প্রধান নেভিগেশন">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full px-3.5 py-1.5 text-[15px] font-bold transition-colors ${
                  isActive
                    ? "border-2 border-[#F2FAF7] bg-[#F2FAF7] text-[#0D3B2C] shadow-[0_4px_14px_rgba(0,0,0,0.2)]"
                    : "border border-[#3FA882]/55 bg-[#175742]/75 text-[#E2F1EC] hover:border-[#68C4A3] hover:bg-[#1E6D52] hover:text-white"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right: Search, Account, Wishlist, Pill Cart */}
        <div className="flex shrink-0 items-center gap-0.5 min-[400px]:gap-1 sm:gap-2">
          <button
            type="button"
            aria-label={searchOpen ? "অনুসন্ধান বন্ধ করুন" : "পণ্য খুঁজুন"}
            aria-expanded={searchOpen}
            onClick={() => {
              setSearchOpen((v) => !v);
              setMobileOpen(false);
            }}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border transition-colors ${
              searchOpen
                ? "border-[#F2FAF7] bg-[#F2FAF7] text-[#0D3B2C]"
                : "border-[#3FA882]/65 bg-[#175742]/80 text-[#F2FAF7] hover:border-[#68C4A3] hover:bg-[#1E6D52] hover:text-white"
            }`}
          >
            {searchOpen ? (
              <X className="h-4 w-4 sm:h-5 sm:w-5" />
            ) : (
              <Search className="h-4 w-4 sm:h-5 sm:w-5" />
            )}
          </button>

          <Link
            to="/account"
            aria-label="অ্যাকাউন্ট"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#3FA882]/65 bg-[#175742]/80 text-[#F2FAF7] hover:border-[#68C4A3] hover:bg-[#1E6D52] hover:text-white transition-colors"
          >
            <User className="h-4 w-4 sm:h-5 sm:w-5" />
          </Link>

          <Link
            to="/wishlist"
            aria-label="পছন্দের তালিকা"
            className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#3FA882]/65 bg-[#175742]/80 text-[#F2FAF7] hover:border-[#68C4A3] hover:bg-[#1E6D52] hover:text-white transition-colors"
          >
            <Heart className="h-4 w-4 sm:h-5 sm:w-5" />
            {wishlist.length > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ochre px-1 text-[10px] font-semibold text-white">
                {toBengaliNumber(wishlist.length)}
              </span>
            )}
          </Link>

          <button
            type="button"
            aria-label="কার্ট খুলুন"
            onClick={() => setIsCartOpen(true)}
            className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-full border border-[#3FA882]/80 bg-[#175742] px-1.5 text-sm font-semibold text-[#F2FAF7] hover:border-[#68C4A3] hover:bg-[#1E6D52] min-[400px]:px-2.5 sm:gap-2 sm:px-3.5 transition-colors"
          >
            <ShoppingBag className="h-4 w-4 shrink-0 text-[#9EE0C7]" />
            <span className="hidden sm:inline">কার্ট</span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E2F1EC] px-1 text-xs font-bold text-[#0D3B2C]">
              {toBengaliNumber(cartCount)}
            </span>
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-[#19674D]/35 bg-[#EDF7F3]/95 backdrop-blur-sm">
          <div className="mx-auto max-w-3xl px-3 py-3 sm:px-6">
            <form onSubmit={handleSearch} className="relative flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <Input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      setSearchOpen(false);
                    }
                  }}
                  placeholder="পণ্য, ক্যাটাগরি বা উৎস খুঁজুন..."
                  aria-label="পণ্য অনুসন্ধান"
                  className="min-h-[44px] w-full rounded-full border-[#19674D]/75 bg-white pl-10 pr-11 text-sm"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="লেখা মুছুন"
                    onClick={() => {
                      setQuery("");
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-0 top-1/2 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                aria-label="খুঁজুন"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#073123] px-4 text-xs font-bold text-white hover:bg-[#0D4A36] transition-colors"
              >
                <Search className="h-3.5 w-3.5" />
                <span>খুঁজুন</span>
              </button>
              <button
                type="button"
                aria-label="অনুসন্ধান বন্ধ করুন"
                onClick={() => setSearchOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-[#19674D]/55 bg-white text-ink-muted hover:bg-[#C1E1D6] hover:text-ink transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </form>

            {query.trim().length > 0 && (
              <div
                role="listbox"
                aria-label="অনুসন্ধান ফলাফল"
                className="mt-2 overflow-hidden rounded-2xl border border-[#19674D]/60 bg-white shadow-lg"
              >
                {searchResults.length > 0 ? (
                  <ul role="presentation" className="divide-y divide-[#19674D]/15">
                    {searchResults.map((product) => (
                      <li key={product.id} role="presentation">
                        <Link
                          role="option"
                          aria-selected={false}
                          to={`/product/${product.id}`}
                          onClick={() => setSearchOpen(false)}
                          className="flex min-h-[44px] items-center gap-3 px-3.5 py-2.5 hover:bg-[#EDF7F3] transition-colors"
                        >
                          {product.thumbnail && product.thumbnail.trim() !== "" && (
                            <img
                              src={product.thumbnail}
                              alt={product.name}
                              className="h-11 w-11 shrink-0 rounded-lg border border-[#19674D]/25 object-cover bg-surface"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-ink">
                              {product.name}
                            </p>
                            <p className="truncate text-xs text-ink-muted">
                              {product.categories[0] || product.origin}
                            </p>
                          </div>
                          <span className="shrink-0 font-display text-sm font-bold text-forest">
                            {formatBDT(product.price)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-3 text-center text-sm text-ink-muted">
                    "{query.trim()}" এর জন্য কোনো পণ্য পাওয়া যায়নি
                  </p>
                )}
                <Link
                  role="option"
                  aria-selected={false}
                  to={`/shop?q=${encodeURIComponent(query.trim())}`}
                  onClick={() => setSearchOpen(false)}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 border-t border-[#19674D]/20 bg-[#EDF7F3] px-4 py-2.5 text-xs font-bold text-[#073123] hover:bg-[#DCECE7] transition-colors"
                >
                  <span>সকল ফলাফল দেখুন</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {mobileOpen && (
        <div className="border-t border-stone-border bg-white px-4 py-4 lg:hidden">
          <form onSubmit={handleSearch} className="mb-4 flex gap-2">
            <Input
              aria-label="মোবাইল পণ্য অনুসন্ধান"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="পণ্য খুঁজুন..."
              className="min-h-[44px] flex-1"
            />
            <button
              type="submit"
              aria-label="খুঁজুন"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md bg-[#0E4D24] text-white"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center rounded-xl px-3 py-2 text-[15px] font-bold ${
                    isActive
                      ? "border-2 border-black bg-[#073123] text-white shadow-md"
                      : "border border-transparent text-ink hover:bg-surface"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
