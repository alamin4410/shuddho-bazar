import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, Check, Heart, Minus, Plus, ShieldCheck, ShoppingBag, Star, Truck } from "lucide-react";
import { PRODUCTS } from "@/data/products";
import { useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { ProductCard } from "@/components/ProductCard";

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, isWishlisted } = useStore();

  const product =
    PRODUCTS.find((p) => String(p.id) === id) ||
    PRODUCTS.find((p) => p.slug === id);

  const [selectedVariant, setSelectedVariant] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState("");
  const [activeAction, setActiveAction] = useState<"cart" | "order">("order");

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.default_variant || product.variants[0]?.label || "");
      setActiveImage(product.images[0] || product.thumbnail);
      setQuantity(1);
    }
  }, [product]);

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">পণ্যটি পাওয়া যায়নি</h1>
        <p className="mt-2 text-sm text-ink-muted">
          দুঃখিত, আপনি যে পণ্যটি খুঁজছেন তা পাওয়া যায়নি।
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-forest px-6 text-sm font-medium text-paper hover:bg-forest-light transition-colors"
        >
          সকল পণ্য দেখুন
        </Link>
      </div>
    );
  }

  const activeVariant =
    product.variants.find((v) => v.label === selectedVariant) || product.variants[0];
  const activePrice = activeVariant ? activeVariant.price : product.price;
  const activeRegular = activeVariant ? activeVariant.regular_price : product.regular_price;
  const wished = isWishlisted(product.id);

  const related = PRODUCTS.filter(
    (p) =>
      p.id !== product.id &&
      p.category_slugs.some((slug) => product.category_slugs.includes(slug)),
  ).slice(0, 4);

  const relatedDisplay =
    related.length >= 4
      ? related
      : [
          ...related,
          ...PRODUCTS.filter((p) => p.id !== product.id && !related.includes(p)).slice(
            0,
            4 - related.length,
          ),
        ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="ব্রেডক্রাম্ব" className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-[#2A4D40]">
        <Link to="/" className="hover:text-[#073123]">হোম</Link>
        <span>/</span>
        <Link to="/shop" className="hover:text-[#073123]">সকল পণ্য</Link>
        <span>/</span>
        <span className="font-bold text-[#073123]">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-square overflow-hidden rounded-xl border border-stone-border bg-surface">
            {(activeImage || product.thumbnail) && (activeImage || product.thumbnail).trim() !== "" && (
              <img
                src={activeImage || product.thumbnail}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            )}
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-3">
              {product.images
                .filter((img) => img && img.trim() !== "")
                .map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={`h-20 w-20 overflow-hidden rounded-md border bg-surface transition-colors ${
                      activeImage === img ? "border-forest" : "border-stone-border"
                    }`}
                  >
                    <img src={img} alt={`${product.name} ${i + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="lg:col-span-6 flex flex-col">
          <div className="flex items-center gap-2.5">
            <Badge>{product.categories[0] ?? "পণ্য"}</Badge>
            <span className="text-xs font-semibold text-[#2A4D40]">উৎস: {product.origin}</span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold text-ink sm:text-3xl">
            {product.name}
          </h1>

          <div className="mt-3 flex items-center gap-3 text-sm">
            <div className="flex items-center gap-1 text-ochre">
              <Star className="h-4 w-4 fill-current" />
              <span className="font-semibold text-ink">{toBengaliNumber(product.rating)}</span>
            </div>
            <span className="font-medium text-[#2A4D40]">
              ({toBengaliNumber(product.review_count)}টি যাচাইকৃত রিভিউ)
            </span>
          </div>

          <div className="mt-5 flex items-baseline gap-3 border-y border-[#19674D]/30 py-4">
            <span className="font-display text-3xl font-bold text-forest">
              {formatBDT(activePrice)} টাকা
            </span>
            {activeRegular > activePrice && (
              <span className="text-base font-medium text-[#2A4D40]/75 line-through">
                {formatBDT(activeRegular)} টাকা
              </span>
            )}
            {product.in_stock && (
              <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-forest">
                <Check className="h-3.5 w-3.5" />
                স্টকে আছে
              </span>
            )}
          </div>

          <p className="mt-4 text-sm font-medium leading-relaxed text-[#2A4D40]">
            {product.short_description}
          </p>

          {product.variants.length > 0 && (
            <div className="mt-6">
              <span className="block text-sm font-medium text-ink mb-2">পরিমাণ নির্বাচন করুন</span>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => setSelectedVariant(v.label)}
                    className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
                      v.label === selectedVariant
                        ? "border-2 border-black bg-[#073123] text-white ring-2 ring-black/20 shadow-[0_4px_14px_rgba(0,0,0,0.28)]"
                        : "border border-[#19674D]/75 bg-mint-fine-grid-soft text-[#0D3326] hover:bg-[#DCECE7]"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="inline-flex h-11 items-center rounded-full border border-[#19674D]/75 bg-mint-fine-grid-soft px-1">
              <button
                type="button"
                aria-label="পরিমাণ কমান"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 text-ink hover:text-forest"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold">
                {toBengaliNumber(quantity)}
              </span>
              <button
                type="button"
                aria-label="পরিমাণ বাড়ান"
                onClick={() => setQuantity((q) => q + 1)}
                className="px-3 text-ink hover:text-forest"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="lg"
              variant="outline"
              className={`flex-1 min-w-[150px] font-bold transition-colors ${
                activeAction === "cart"
                  ? "border-2 border-black bg-[#073123] text-white ring-2 ring-black/20 shadow-[0_4px_14px_rgba(0,0,0,0.28)] hover:bg-[#135D44]"
                  : "border border-[#19674D]/75 bg-mint-fine-grid-soft text-[#0D3326] hover:bg-[#C1E1D6]"
              }`}
              onClick={() => {
                setActiveAction("cart");
                addToCart(product.id, selectedVariant, quantity, false);
              }}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>কার্টে যোগ করুন</span>
            </Button>

            <Button
              size="lg"
              variant="outline"
              className={`flex-1 min-w-[165px] font-bold transition-colors ${
                activeAction === "order"
                  ? "border-2 border-black bg-[#073123] text-white ring-2 ring-black/20 shadow-[0_4px_14px_rgba(0,0,0,0.28)] hover:bg-[#135D44]"
                  : "border border-[#19674D]/75 bg-mint-fine-grid-soft text-[#0D3326] hover:bg-[#C1E1D6]"
              }`}
              onClick={() => {
                setActiveAction("order");
                addToCart(product.id, selectedVariant, quantity, false);
                navigate("/checkout");
              }}
            >
              <span>এখনই অর্ডার করুন</span>
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Button
              size="lg"
              variant="outline"
              aria-label={wished ? "পছন্দের তালিকা থেকে সরান" : "পছন্দের তালিকায় যোগ করুন"}
              onClick={() => toggleWishlist(product.id)}
              className={wished ? "border-ochre/40 text-ochre" : ""}
            >
              <Heart className={`h-4 w-4 ${wished ? "fill-current" : ""}`} />
            </Button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid p-4 shadow-sm">
              <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#073123]" />
              <div className="text-xs">
                <p className="font-bold text-[#073123]">দ্রুত ডেলিভারি</p>
                <p className="mt-0.5 font-medium text-[#2A4D40]">ঢাকায় ২৪-৪৮ ঘণ্টা, ঢাকার বাইরে ২-৪ দিন</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid p-4 shadow-sm">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#073123]" />
              <div className="text-xs">
                <p className="font-bold text-[#073123]">১০০% বিশুদ্ধতার গ্যারান্টি</p>
                <p className="mt-0.5 font-medium text-[#2A4D40]">কোনো কৃত্রিম রং বা প্রিজারভেটিভ নেই</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs: Description & Reviews */}
      <div className="mt-14 border-t border-stone-border pt-10">
        <Tabs defaultValue="description">
          <TabsList>
            <TabsTrigger value="description">বিস্তারিত বিবরণ</TabsTrigger>
            <TabsTrigger value="reviews">
              গ্রাহকদের রিভিউ ({toBengaliNumber(product.reviews.length)})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="description" className="rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid p-6 shadow-sm">
            <div className="whitespace-pre-line text-sm leading-relaxed text-ink-muted">
              {product.description}
            </div>
          </TabsContent>

          <TabsContent value="reviews" className="space-y-4">
            {product.reviews.length === 0 ? (
              <p className="rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid p-6 text-sm text-ink-muted">
                এই পণ্যে এখনো কোনো রিভিউ যোগ হয়নি।
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {product.reviews.map((rev, idx) => (
                  <div
                    key={`${rev.author}-${idx}`}
                    className="rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid-soft p-5 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-ink">{rev.author}</p>
                        <p className="text-xs text-ink-muted">{rev.location}</p>
                      </div>
                      <span className="text-xs text-ink-muted">{rev.date}</span>
                    </div>
                    <div className="flex items-center gap-1 text-ochre">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                    <p className="text-sm text-ink-muted">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Related Products */}
      <section className="mt-14 border-t border-stone-border pt-10">
        <h2 className="font-display text-2xl font-bold text-ink mb-6">
          সম্পর্কিত অন্যান্য পণ্য
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {relatedDisplay.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
