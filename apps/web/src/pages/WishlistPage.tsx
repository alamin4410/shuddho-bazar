import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "@/components/ProductCard";
import { toBengaliNumber } from "@/lib/utils";

export function WishlistPage() {
  const { wishlist, products } = useStore();
  const items = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-stone-border pb-6">
        <h1 className="font-display text-3xl font-bold text-ink">পছন্দের তালিকা</h1>
        <p className="mt-1 text-sm text-ink-muted">
          মোট {toBengaliNumber(items.length)}টি সংরক্ষিত পণ্য
        </p>
      </div>

      {items.length === 0 ? (
        <div className="my-16 rounded-lg border border-[#19674D]/75 bg-mint-fine-grid-soft p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-paper border border-stone-border text-ink-muted">
            <Heart className="h-5 w-5" />
          </div>
          <h2 className="font-display text-xl font-semibold text-ink">
            আপনার পছন্দের তালিকা খালি
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            পছন্দের পণ্য সংরক্ষণ করতে পণ্যের কার্ডের হার্ট আইকনে ক্লিক করুন।
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-md bg-forest px-6 text-sm font-medium text-paper hover:bg-forest-light transition-colors"
          >
            দোকানে ঘুরে দেখুন
          </Link>
        </div>
      ) : (
        <>
          <h2 className="sr-only">সংরক্ষিত পণ্যসমূহ</h2>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
