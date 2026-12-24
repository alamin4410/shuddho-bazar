import { Link } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2, Truck } from "lucide-react";
import { PRODUCTS } from "@/data/products";
import { getVariantPrice, useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/Sheet";

export function CartSheet() {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeFromCart,
    subtotal,
    discount,
    appliedCoupon,
    cartCount,
  } = useStore();

  const total = Math.max(0, subtotal - discount);
  const FREE_SHIPPING_THRESHOLD = 1500;
  const isFreeShipping = appliedCoupon === "FREEDEL" || subtotal >= FREE_SHIPPING_THRESHOLD;
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const freeShippingPercent = isFreeShipping
    ? 100
    : Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>বাজারের ব্যাগ ({toBengaliNumber(cartCount)})</SheetTitle>
          <SheetDescription>
            {cart.length > 0
              ? "আপনার নির্বাচিত পণ্যসমূহ নিচে দেখানো হয়েছে।"
              : "আপনার ব্যাগটি বর্তমানে খালি রয়েছে।"}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#19674D]/50 bg-[#EDF7F3] text-[#0D3326]">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <p className="font-display text-base font-medium text-ink">
                কোনো পণ্য যোগ করা হয়নি
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                শুদ্ধ বাজারের খাঁটি পণ্য দেখতে দোকানে ঘুরে আসুন।
              </p>
              <Link
                to="/shop"
                onClick={() => setIsCartOpen(false)}
                className="mt-5 inline-flex h-10 items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-6 text-sm font-bold text-[#0D3326] hover:bg-[#B0D8CA] transition-colors"
              >
                দোকানে যান
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-stone-border">
              {cart.map((item) => {
                const product = PRODUCTS.find((p) => p.id === item.productId);
                if (!product) return null;
                const unitPrice = getVariantPrice(product, item.variantLabel);
                return (
                  <li
                    key={`${item.productId}-${item.variantLabel}`}
                    className="flex gap-3.5 py-4"
                  >
                    {product.thumbnail && product.thumbnail.trim() !== "" && (
                      <img
                        src={product.thumbnail}
                        alt={product.name}
                        className="h-16 w-16 shrink-0 rounded-md border border-stone-border object-cover bg-surface"
                      />
                    )}
                    <div className="flex flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/product/${product.id}`}
                          onClick={() => setIsCartOpen(false)}
                          className="pt-0.5 text-sm font-semibold leading-relaxed text-ink hover:text-forest line-clamp-1"
                        >
                          {product.name}
                        </Link>
                        <button
                          type="button"
                          aria-label="পণ্য সরান"
                          onClick={() => removeFromCart(item.productId, item.variantLabel)}
                          className="text-ink-muted hover:text-ochre transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <span className="mt-0.5 text-xs text-ink-muted">
                        পরিমাণ: {item.variantLabel}
                      </span>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-md border border-stone-border bg-surface">
                          <button
                            type="button"
                            aria-label="পরিমাণ কমান"
                            onClick={() =>
                              updateQuantity(item.productId, item.variantLabel, item.quantity - 1)
                            }
                            className="p-1 text-ink hover:text-forest"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-medium">
                            {toBengaliNumber(item.quantity)}
                          </span>
                          <button
                            type="button"
                            aria-label="পরিমাণ বাড়ান"
                            onClick={() =>
                              updateQuantity(item.productId, item.variantLabel, item.quantity + 1)
                            }
                            className="p-1 text-ink hover:text-forest"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-forest">
                          {formatBDT(unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#19674D]/30 bg-[#EDF7F3]/90 px-6 py-4 space-y-3">
            {/* Free Shipping Progress Bar */}
            <div className="rounded-xl border border-[#19674D]/35 bg-white/85 px-3 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0D3326]">
                <Truck className="h-3.5 w-3.5 shrink-0 text-[#19674D]" />
                {isFreeShipping ? (
                  <span className="text-[#19674D]">
                    অভিনন্দন! আপনি ফ্রি ডেলিভারি পেয়েছেন ✓
                  </span>
                ) : (
                  <span>
                    ফ্রি ডেলিভারির (৳১,৫০০) জন্য আর{" "}
                    <strong className="text-[#19674D]">
                      {formatBDT(remainingForFreeShipping)}
                    </strong>{" "}
                    যোগ করুন
                  </span>
                )}
              </div>
              <div
                role="progressbar"
                aria-label="ফ্রি ডেলিভারি অগ্রগতি"
                aria-valuenow={freeShippingPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#DCECE7]"
              >
                <div
                  className="h-full rounded-full bg-[#19674D] transition-all duration-300"
                  style={{ width: `${freeShippingPercent}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-ink-muted">
                <span>মোট মূল্য</span>
                <span>{formatBDT(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-ochre">
                  <span>কুপন ছাড়</span>
                  <span>-{formatBDT(discount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-stone-border pt-2 font-display text-base font-bold text-ink">
                <span>সর্বমোট</span>
                <span className="text-forest">{formatBDT(total)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/cart"
                onClick={() => setIsCartOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-full border border-[#19674D]/75 bg-[#EDF7F3] text-sm font-semibold text-[#0D3326] hover:bg-[#DCECE7] transition-colors"
              >
                ব্যাগ দেখুন
              </Link>
              <Link
                to="/checkout"
                onClick={() => setIsCartOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] text-sm font-bold text-[#0D3326] hover:bg-[#B0D8CA] transition-colors"
              >
                চেকআউট
              </Link>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
