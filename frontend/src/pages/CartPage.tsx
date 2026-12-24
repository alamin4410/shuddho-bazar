import { useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Tag, Trash2, Truck, X } from "lucide-react";
import { PRODUCTS } from "@/data/products";
import { getVariantPrice, useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function CartPage() {
  const {
    cart,
    updateQuantity,
    removeFromCart,
    subtotal,
    discount,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    getShippingFee,
  } = useStore();

  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const shipping = getShippingFee("dhaka");
  const total = Math.max(0, subtotal - discount + shipping);
  const FREE_SHIPPING_THRESHOLD = 1500;
  const isFreeShipping = appliedCoupon === "FREEDEL" || subtotal >= FREE_SHIPPING_THRESHOLD;
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const freeShippingPercent = isFreeShipping
    ? 100
    : Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyCoupon(couponInput);
    setCouponMsg({ ok: res.ok, text: res.message });
    if (res.ok) setCouponInput("");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-stone-border pb-6">
        <h1 className="font-display text-3xl font-bold text-ink">বাজারের ব্যাগ</h1>
        <p className="mt-1 text-sm text-ink-muted">
          চেকআউটের আগে আপনার নির্বাচিত পণ্য ও পরিমাণ যাচাই করুন
        </p>
      </div>

      {cart.length === 0 ? (
        <div className="my-16 rounded-lg border border-[#19674D]/75 bg-mint-fine-grid-soft p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#19674D]/75 bg-mint-fine-grid text-ink-muted">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <h2 className="font-display text-xl font-semibold text-ink">
            আপনার ব্যাগটি খালি
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            পণ্য যোগ করতে আমাদের দোকানে ঘুরে আসুন।
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-forest px-6 text-sm font-medium text-paper hover:bg-forest-light transition-colors"
          >
            দোকানে যান
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="overflow-hidden rounded-lg border border-[#19674D]/75 bg-mint-fine-grid">
              <ul className="divide-y divide-stone-border">
                {cart.map((item) => {
                  const product = PRODUCTS.find((p) => p.id === item.productId);
                  if (!product) return null;
                  const unitPrice = getVariantPrice(product, item.variantLabel);
                  return (
                    <li
                      key={`${item.productId}-${item.variantLabel}`}
                      className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-4">
                        {product.thumbnail && product.thumbnail.trim() !== "" && (
                          <img
                            src={product.thumbnail}
                            alt={product.name}
                            className="h-20 w-20 shrink-0 rounded-md border border-[#19674D]/75 bg-mint-fine-grid-soft object-cover"
                          />
                        )}
                        <div>
                          <Link
                            to={`/product/${product.id}`}
                            className="font-display text-base font-semibold text-ink hover:text-forest"
                          >
                            {product.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            পরিমাণ: {item.variantLabel}
                          </p>
                          <p className="mt-1 text-sm font-medium text-forest">
                            {formatBDT(unitPrice)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <div className="inline-flex h-9 items-center rounded-md border border-[#19674D]/75 bg-mint-fine-grid-soft">
                          <button
                            type="button"
                            aria-label="পরিমাণ কমান"
                            onClick={() =>
                              updateQuantity(item.productId, item.variantLabel, item.quantity - 1)
                            }
                            className="px-2.5 text-ink hover:text-forest"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-medium">
                            {toBengaliNumber(item.quantity)}
                          </span>
                          <button
                            type="button"
                            aria-label="পরিমাণ বাড়ান"
                            onClick={() =>
                              updateQuantity(item.productId, item.variantLabel, item.quantity + 1)
                            }
                            className="px-2.5 text-ink hover:text-forest"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="w-24 text-right font-display text-base font-bold text-ink">
                          {formatBDT(unitPrice * item.quantity)}
                        </span>

                        <button
                          type="button"
                          aria-label="পণ্য সরান"
                          onClick={() => removeFromCart(item.productId, item.variantLabel)}
                          className="rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ochre transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-5">
            <div className="rounded-lg border border-[#19674D]/75 bg-mint-fine-grid-soft p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-ink">অর্ডার সারসংক্ষেপ</h2>

              {/* Free Shipping Progress Bar */}
              <div className="rounded-xl border border-[#19674D]/40 bg-paper px-3.5 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0D3326]">
                  <Truck className="h-4 w-4 shrink-0 text-[#19674D]" />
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

              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <label className="block text-xs font-medium text-ink-muted">
                  কুপন কোড (SHUDDHO10 / FREEDEL)
                </label>
                <div className="flex gap-2">
                  <Input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="কুপন লিখুন"
                    className="h-9"
                  />
                  <Button type="submit" size="sm" variant="outline">
                    প্রয়োগ
                  </Button>
                </div>
                {couponMsg && (
                  <p className={`text-xs ${couponMsg.ok ? "text-forest" : "text-ochre"}`}>
                    {couponMsg.text}
                  </p>
                )}
                {appliedCoupon && (
                  <div className="flex items-center justify-between rounded-md border border-forest/20 bg-paper px-3 py-1.5 text-xs text-forest">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Tag className="h-3.5 w-3.5" />
                      {appliedCoupon} সক্রিয়
                    </span>
                    <button
                      type="button"
                      aria-label="কুপন সরান"
                      onClick={removeCoupon}
                      className="text-ink-muted hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </form>

              <div className="space-y-2 border-t border-stone-border pt-4 text-sm">
                <div className="flex justify-between text-ink-muted">
                  <span>উপ-মোট</span>
                  <span>{formatBDT(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-ochre">
                    <span>কুপন ছাড়</span>
                    <span>-{formatBDT(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-ink-muted">
                  <span>ডেলিভারি (ঢাকা)</span>
                  <span>{shipping === 0 ? "ফ্রি" : formatBDT(shipping)}</span>
                </div>
                <div className="flex justify-between border-t border-stone-border pt-3 font-display text-base font-bold text-ink">
                  <span>সর্বমোট</span>
                  <span className="text-forest">{formatBDT(total)}</span>
                </div>
              </div>

              <Link
                to="/checkout"
                className="inline-flex h-11 w-full items-center justify-center rounded-md bg-forest text-sm font-medium text-paper hover:bg-forest-light transition-colors"
              >
                চেকআউটে যান
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
