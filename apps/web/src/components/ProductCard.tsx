import { Link, useNavigate } from "react-router-dom";
import { Eye, Heart, Star } from "lucide-react";
import type { Product } from "@/data/products";
import { useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
}

const TOP_PICK_IDS = new Set([1058, 1271]);

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart, toggleWishlist, isWishlisted, setQuickViewProduct } = useStore();
  const navigate = useNavigate();
  const wished = isWishlisted(product.id);
  const inStock = product.in_stock;

  const badgeLabel = !inStock
    ? "স্টক শেষ"
    : product.on_sale && product.discount_percent > 0
      ? `${toBengaliNumber(product.discount_percent)}% ছাড়`
      : TOP_PICK_IDS.has(product.id)
        ? "সেরা পছন্দ"
        : null;

  const handleAddToCart = () => {
    if (!inStock) return;
    addToCart(product.id, product.default_variant, 1, false);
  };

  const handleDirectCheckout = () => {
    if (!inStock) return;
    addToCart(product.id, product.default_variant, 1, false);
    navigate("/checkout");
  };

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid-soft p-3 transition-colors hover:border-[#072B1F]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[#19674D]/35 bg-[#E8F4EF]">
        {product.thumbnail && product.thumbnail.trim() !== "" && (
          <img
            src={product.thumbnail}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        )}

        {badgeLabel && (
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full border border-[#19674D] bg-sage px-2.5 py-0.5 text-[11px] font-semibold text-sage-ink">
            {badgeLabel}
          </span>
        )}

        <button
          type="button"
          aria-label={wished ? "পছন্দের তালিকা থেকে সরান" : "পছন্দের তালিকায় যোগ করুন"}
          onClick={() => toggleWishlist(product.id)}
          className={`absolute right-2.5 top-2.5 z-10 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-white/95 shadow-sm transition-colors ${
            wished ? "text-ochre" : "text-[#0D3326] hover:bg-[#E5F2EE]"
          }`}
        >
          <Heart className={`h-4 w-4 ${wished ? "fill-current" : ""}`} />
        </button>

        <button
          type="button"
          aria-label="দ্রুত দেখুন"
          title="দ্রুত দেখুন"
          onClick={() => setQuickViewProduct(product)}
          className="absolute bottom-2.5 right-2.5 z-10 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-white/95 text-[#0D3326] shadow-sm transition-colors hover:bg-[#E5F2EE]"
        >
          <Eye className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-1 flex-col px-1 pt-3 pb-1">
        <Link
          to={`/product/${product.id}`}
          className="inline-flex min-h-[44px] items-center font-display text-[15px] font-semibold leading-relaxed text-ink hover:text-forest transition-colors after:absolute after:inset-0 after:z-0"
        >
          <span className="line-clamp-1">{product.name}</span>
        </Link>

        <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <span className="font-semibold text-ink">{toBengaliNumber(product.rating)}</span>
          <span>({toBengaliNumber(product.review_count)} রিভিউ)</span>
        </div>

        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-display text-lg font-bold text-ink">
            {formatBDT(product.price)}
          </span>
          {product.on_sale && product.regular_price > product.price && (
            <span className="text-xs text-ink-muted line-through">
              {formatBDT(product.regular_price)}
            </span>
          )}
        </div>

        <div className="relative z-10 mt-auto grid grid-cols-2 gap-2 pt-3">
          <button
            type="button"
            disabled={!inStock}
            onClick={handleAddToCart}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-[#EDF7F3] px-2.5 text-xs font-semibold text-[#0D3326] hover:bg-[#DCECE7] disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          >
            {inStock ? "কার্টে রাখুন" : "স্টক শেষ"}
          </button>
          <button
            type="button"
            disabled={!inStock}
            onClick={handleDirectCheckout}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-2.5 text-xs font-bold text-[#0D3326] hover:bg-[#B0D8CA] disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          >
            এখনই কিনুন
          </button>
        </div>
      </div>
    </article>
  );
}
