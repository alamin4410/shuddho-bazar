import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, Check, Heart, Minus, Plus, ShieldCheck, ShoppingBag, Star, Truck } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { ProductCard } from "@/components/ProductCard";

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, addToCart, toggleWishlist, isWishlisted, refreshSiteData } = useStore();

  const product =
    products.find((p) => String(p.id) === id) ||
    products.find((p) => p.slug === id);

  const [selectedVariant, setSelectedVariant] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState("");
  const [activeAction, setActiveAction] = useState<"cart" | "order">("order");
  const [activeTab, setActiveTab] = useState("description");
  const [revAuthor, setRevAuthor] = useState("");
  const [revLocation, setRevLocation] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");
  const [revSubmitting, setRevSubmitting] = useState(false);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || revSubmitting) return;
    const author = revAuthor.trim();
    const comment = revComment.trim();
    if (!author) {
      toast.error("অনুগ্রহ করে আপনার নাম লিখুন।");
      return;
    }
    if (!comment) {
      toast.error("অনুগ্রহ করে আপনার মন্তব্য লিখুন।");
      return;
    }
    setRevSubmitting(true);
    try {
      const res = await fetch(`/api/products/${product.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author,
          location: revLocation.trim() || "বাংলাদেশ",
          rating: revRating,
          comment,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "রিভিউ পাঠানো যায়নি");
      }
      setRevAuthor("");
      setRevLocation("");
      setRevRating(5);
      setRevComment("");
      await refreshSiteData();
      toast.success("আপনার মূল্যবান রিভিউয়ের জন্য ধন্যবাদ!");
    } catch (err: any) {
      toast.error(err.message || "রিভিউ পাঠানো যায়নি");
    } finally {
      setRevSubmitting(false);
    }
  };

  useEffect(() => {
    setQuantity(1);
    setActiveAction("order");
    setActiveTab("description");
  }, [id]);

  useEffect(() => {
    if (product) {
      setSelectedVariant((prev) =>
        prev && product.variants.some((v) => v.label === prev)
          ? prev
          : product.default_variant || product.variants[0]?.label || "",
      );
      setActiveImage((prev) =>
        prev && (product.images.includes(prev) || prev === product.thumbnail)
          ? prev
          : product.images[0] || product.thumbnail,
      );
    }
  }, [id, product]);

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">পণ্যটি পাওয়া যায়নি</h1>
        <h2 className="sr-only">পণ্য অনুসন্ধান পরামর্শ</h2>
        <p className="mt-2 text-sm text-ink-muted">
          দুঃখিত, আপনি যে পণ্যটি খুঁজছেন তা পাওয়া যায়নি।
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-md bg-forest px-6 text-sm font-medium text-paper hover:bg-forest-light transition-colors"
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
  const inStock = product.in_stock;

  const related = products.filter(
    (p) =>
      p.id !== product.id &&
      p.category_slugs.some((slug) => product.category_slugs.includes(slug)),
  ).slice(0, 4);

  const relatedDisplay =
    related.length >= 4
      ? related
      : [
          ...related,
          ...products.filter((p) => p.id !== product.id && !related.includes(p)).slice(
            0,
            4 - related.length,
          ),
        ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="ব্রেডক্রাম্ব" className="mb-6 flex flex-wrap items-center gap-1 text-xs font-medium text-[#2A4D40]">
        <Link to="/" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-1.5 hover:text-[#073123]">হোম</Link>
        <span>/</span>
        <Link to="/shop" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-1.5 hover:text-[#073123]">সকল পণ্য</Link>
        <span>/</span>
        <span className="font-bold text-[#073123]">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-video overflow-hidden rounded-xl border border-stone-border bg-surface">
            {(activeImage || product.thumbnail) && (activeImage || product.thumbnail).trim() !== "" && (
              <img
                src={activeImage || product.thumbnail}
                alt={product.name}
                decoding="async"
                className="h-full w-full object-cover"
              />
            )}
          </div>
          {(() => {
            const validImages = product.images.filter((img) => img && img.trim() !== "");
            if (validImages.length <= 1) return null;
            return (
              <div className="flex gap-3">
                {validImages.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={`w-28 aspect-video overflow-hidden rounded-md border bg-surface transition-colors ${
                      activeImage === img ? "border-forest ring-2 ring-forest/30" : "border-stone-border"
                    }`}
                  >
                    <img src={img} alt={`${product.name} ${i + 1}`} decoding="async" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            );
          })()}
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
            {inStock ? (
              <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-forest">
                <Check className="h-3.5 w-3.5" />
                স্টকে আছে
              </span>
            ) : (
              <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                স্টক শেষ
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
                    className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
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
            <div className="inline-flex min-h-[44px] items-center rounded-full border border-[#19674D]/75 bg-mint-fine-grid-soft px-1">
              <button
                type="button"
                aria-label="পরিমাণ কমান"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink hover:text-forest"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center text-sm font-semibold">
                {toBengaliNumber(quantity)}
              </span>
              <button
                type="button"
                aria-label="পরিমাণ বাড়ান"
                onClick={() => setQuantity((q) => Math.min(999, q + 1))}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink hover:text-forest"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="lg"
              variant="outline"
              disabled={!inStock}
              className={`flex-1 min-w-[150px] font-bold transition-colors ${
                activeAction === "cart"
                  ? "border-2 border-black bg-[#073123] text-white ring-2 ring-black/20 shadow-[0_4px_14px_rgba(0,0,0,0.28)] hover:bg-[#135D44]"
                  : "border border-[#19674D]/75 bg-mint-fine-grid-soft text-[#0D3326] hover:bg-[#C1E1D6]"
              }`}
              onClick={() => {
                if (!inStock) return;
                setActiveAction("cart");
                addToCart(product.id, selectedVariant, quantity, false);
              }}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{inStock ? "কার্টে যোগ করুন" : "স্টক শেষ"}</span>
            </Button>

            <Button
              size="lg"
              variant="outline"
              disabled={!inStock}
              className={`flex-1 min-w-[165px] font-bold transition-colors ${
                activeAction === "order"
                  ? "border-2 border-black bg-[#073123] text-white ring-2 ring-black/20 shadow-[0_4px_14px_rgba(0,0,0,0.28)] hover:bg-[#135D44]"
                  : "border border-[#19674D]/75 bg-mint-fine-grid-soft text-[#0D3326] hover:bg-[#C1E1D6]"
              }`}
              onClick={() => {
                if (!inStock) return;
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
              className={`min-h-[44px] min-w-[44px] ${wished ? "border-ochre/40 text-ochre" : ""}`}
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
        <Tabs value={activeTab} onValueChange={setActiveTab}>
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

          <TabsContent value="reviews" className="space-y-6">
            <form
              onSubmit={handleSubmitReview}
              className="rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid p-5 shadow-sm space-y-3"
            >
              <h3 className="font-display text-base font-bold text-ink">আপনার রিভিউ লিখুন</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  required
                  value={revAuthor}
                  onChange={(e) => setRevAuthor(e.target.value)}
                  placeholder="আপনার নাম *"
                  className="h-10 rounded-xl border border-[#19674D]/60 bg-white px-3 text-sm"
                />
                <input
                  value={revLocation}
                  onChange={(e) => setRevLocation(e.target.value)}
                  placeholder="এলাকা (যেমন: ধানমন্ডি, ঢাকা)"
                  className="h-10 rounded-xl border border-[#19674D]/60 bg-white px-3 text-sm"
                />
                <select
                  aria-label="রেটিং"
                  value={revRating}
                  onChange={(e) => setRevRating(Number(e.target.value))}
                  className="h-10 rounded-xl border border-[#19674D]/60 bg-white px-3 text-sm font-bold"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{toBengaliNumber(n)} স্টার</option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={2}
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="পণ্যটি সম্পর্কে আপনার অভিজ্ঞতা লিখুন *"
                className="w-full rounded-xl border border-[#19674D]/60 bg-white px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={revSubmitting}
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#0D3B2C] px-5 text-xs font-bold text-white hover:bg-[#175742] disabled:opacity-50"
              >
                {revSubmitting ? "পাঠানো হচ্ছে..." : "রিভিউ জমা দিন"}
              </button>
            </form>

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
