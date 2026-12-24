import { Link, useNavigate } from "react-router-dom";
import { Heart, Star } from "lucide-react";
import type { Product } from "@/data/products";
import { useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
}

const TOP_PICK_IDS = new Set([1058, 1271]);

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const navigate = useNavigate();
  const wished = isWishlisted(product.id);

  const badgeLabel =
    product.on_sale && product.discount_percent > 0
      ? `${toBengaliNumber(product.discount_percent)}% ছাড়`
      : TOP_PICK_IDS.has(product.id)
      ? "সেরা পছন্দ"
      : null;

  const handleOpenDetail = () => {
    navigate(`/product/${product.id}`);
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product.id, product.default_variant, 1, false);
  };

  const handleDirectCheckout = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product.id, product.default_variant, 1, false);
    navigate("/checkout");
  };

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  return (
    <article
      onClick={handleOpenDetail}
      className="group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid-soft p-3 transition-colors hover:border-[#072B1F]"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[#19674D]/35 bg-[#E8F4EF]">
        <Link
          to={`/product/${product.id}`}
          onClick={(e) => e.stopPropagation()}
          className="block h-full w-full"
        >
          {product.thumbnail && product.thumbnail.trim() !== "" && (
            <img
              src={product.thumbnail}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          )}
        </Link>

        {badgeLabel && (
          <span className="absolute left-2.5 top-2.5 rounded-full border border-[#19674D] bg-sage px-2.5 py-0.5 text-[11px] font-semibold text-sage-ink">
            {badgeLabel}
          </span>
        )}

        <button
          type="button"
          aria-label={wished ? "পছন্দের তালিকা থেকে সরান" : "পছন্দের তালিকায় যোগ করুন"}
          onClick={handleToggleWishlist}
          className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#19674D]/75 bg-white/95 shadow-sm transition-colors ${
            wished ? "text-ochre" : "text-[#0D3326] hover:bg-[#E5F2EE]"
          }`}
        >
          <Heart className={`h-4 w-4 ${wished ? "fill-current" : ""}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col px-1 pt-3 pb-1">
        <Link
          to={`/product/${product.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-display text-[15px] font-semibold leading-relaxed pt-1 text-ink line-clamp-1 hover:text-forest transition-colors"
        >
          {product.name}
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

        <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
          <button
            type="button"
            onClick={handleAddToCart}
            className="inline-flex h-9 items-center justify-center rounded-full border border-[#19674D]/75 bg-[#EDF7F3] px-2.5 text-xs font-semibold text-[#0D3326] hover:bg-[#DCECE7] transition-colors"
          >
            কার্টে রাখুন
          </button>
          <button
            type="button"
            onClick={handleDirectCheckout}
            className="inline-flex h-9 items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-2.5 text-xs font-bold text-[#0D3326] hover:bg-[#B0D8CA] transition-colors"
          >
            এখনই কিনুন
          </button>
        </div>
      </div>
    </article>
  );
}
