import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Star } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export function QuickViewDialog() {
  const { quickViewProduct, setQuickViewProduct, addToCart } = useStore();
  const [selectedVariant, setSelectedVariant] = useState("");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedVariant(
        quickViewProduct.default_variant || quickViewProduct.variants[0]?.label || "",
      );
      setQuantity(1);
    }
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const activeVariant =
    quickViewProduct.variants.find((v) => v.label === selectedVariant) ||
    quickViewProduct.variants[0];
  const activePrice = activeVariant ? activeVariant.price : quickViewProduct.price;
  const activeRegular = activeVariant
    ? activeVariant.regular_price
    : quickViewProduct.regular_price;

  return (
    <Dialog open={Boolean(quickViewProduct)} onOpenChange={() => setQuickViewProduct(null)}>
      <DialogContent className="max-w-3xl">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="aspect-video self-center overflow-hidden rounded-lg border border-stone-border bg-surface">
            {quickViewProduct.thumbnail && quickViewProduct.thumbnail.trim() !== "" && (
              <img
                src={quickViewProduct.thumbnail}
                alt={quickViewProduct.name}
                decoding="async"
                className="h-full w-full object-cover"
              />
            )}
          </div>

          <div className="flex flex-col">
            <DialogHeader className="mb-2">
              <div className="mb-2 flex items-center gap-2">
                <Badge>{quickViewProduct.categories[0] ?? "পণ্য"}</Badge>
                <span className="text-xs text-ink-muted">উৎস: {quickViewProduct.origin}</span>
              </div>
              <DialogTitle>{quickViewProduct.name}</DialogTitle>
              <DialogDescription className="flex items-center gap-2 pt-1">
                <Star className="h-4 w-4 fill-ochre text-ochre" />
                <span className="font-medium text-ink">
                  {toBengaliNumber(quickViewProduct.rating)}
                </span>
                <span>({toBengaliNumber(quickViewProduct.review_count)} রিভিউ)</span>
              </DialogDescription>
            </DialogHeader>

            <div className="my-3 flex items-baseline gap-2.5">
              <span className="font-display text-2xl font-bold text-forest">
                {formatBDT(activePrice)}
              </span>
              {activeRegular > activePrice && (
                <span className="text-sm text-ink-muted line-through">
                  {formatBDT(activeRegular)}
                </span>
              )}
            </div>

            <p className="pt-0.5 text-sm leading-relaxed text-ink-muted line-clamp-3">
              {quickViewProduct.short_description}
            </p>

            {quickViewProduct.variants.length > 0 && (
              <div className="mt-4">
                <span className="block text-xs font-medium text-ink mb-2">পরিমাণ নির্বাচন করুন</span>
                <div className="flex flex-wrap gap-2">
                  {quickViewProduct.variants.map((v) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setSelectedVariant(v.label)}
                      className={`min-h-[44px] min-w-[44px] rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        v.label === selectedVariant
                          ? "border-forest bg-forest text-paper"
                          : "border-stone-border bg-paper text-ink hover:bg-surface"
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center gap-3">
              <div className="inline-flex items-center rounded-md border border-stone-border bg-surface">
                <button
                  type="button"
                  aria-label="পরিমাণ কমান"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink hover:text-forest"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-medium">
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
                className="min-h-[44px] flex-1"
                disabled={!quickViewProduct.in_stock}
                onClick={() => {
                  if (!quickViewProduct.in_stock) return;
                  addToCart(quickViewProduct.id, selectedVariant, quantity, true);
                  setQuickViewProduct(null);
                }}
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{quickViewProduct.in_stock ? "ব্যাগে যোগ করুন" : "স্টক শেষ"}</span>
              </Button>
            </div>

            <Link
              to={`/product/${quickViewProduct.id}`}
              onClick={() => setQuickViewProduct(null)}
              className="mt-4 inline-flex min-h-[44px] items-center text-sm font-medium text-forest hover:underline"
            >
              সম্পূর্ণ বিবরণ দেখুন →
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
