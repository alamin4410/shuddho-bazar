import { useEffect, useRef, useState } from "react";
import { Tag, Truck, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatBDT } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function FreeShippingProgress({ compact = false }: { compact?: boolean }) {
  const { siteSettings, subtotal, discount, appliedCouponRule } = useStore();
  const netSubtotal = Math.max(0, subtotal - discount);
  const threshold = Number(siteSettings.delivery?.freeShippingThreshold ?? 1500);
  const isFreeByCoupon = appliedCouponRule?.type === "free_shipping";
  const isFreeByThreshold = netSubtotal >= threshold;
  const remaining = Math.max(0, threshold - netSubtotal);
  const percent =
    isFreeByCoupon || isFreeByThreshold
      ? 100
      : Math.min(100, Math.round((netSubtotal / threshold) * 100));

  return (
    <div
      className={
        compact
          ? "rounded-xl border border-[#19674D]/35 bg-white/85 px-3 py-2.5"
          : "rounded-xl border border-[#19674D]/40 bg-paper px-3.5 py-3"
      }
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-[#0D3326]">
        <Truck className={`${compact ? "h-3.5 w-3.5" : "h-4 w-4"} shrink-0 text-[#19674D]`} />
        {isFreeByCoupon ? (
          <span className="text-[#19674D]">কুপনের মাধ্যমে ফ্রি ডেলিভারি আনলক হয়েছে ✓</span>
        ) : isFreeByThreshold ? (
          <span className="text-[#19674D]">অভিনন্দন! আপনি ফ্রি ডেলিভারি পেয়েছেন ✓</span>
        ) : (
          <span>
            ফ্রি ডেলিভারির ({formatBDT(threshold)}) জন্য আর{" "}
            <strong className="text-[#19674D]">{formatBDT(remaining)}</strong> যোগ করুন
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label="ফ্রি ডেলিভারি অগ্রগতি"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#DCECE7]"
      >
        <div
          className="h-full rounded-full bg-[#19674D] transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function CartCouponBox({
  inputId,
  compact = false,
  active = true,
}: {
  inputId: string;
  compact?: boolean;
  active?: boolean;
}) {
  const { appliedCoupon, couponLoading, applyCoupon, removeCoupon } = useStore();
  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const prevCouponRef = useRef<string | null>(appliedCoupon);

  useEffect(() => {
    if (!active) setCouponMsg(null);
  }, [active]);

  useEffect(() => {
    if (prevCouponRef.current !== null && appliedCoupon === null) {
      setCouponMsg(null);
    }
    prevCouponRef.current = appliedCoupon;
  }, [appliedCoupon]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (couponLoading) return;
    const res = await applyCoupon(couponInput);
    setCouponMsg({ ok: res.ok, text: res.message });
    if (res.ok) setCouponInput("");
  };

  return (
    <form onSubmit={handleApplyCoupon} className={compact ? "space-y-1.5" : "space-y-2"}>
      <label
        htmlFor={inputId}
        className={
          compact
            ? "block text-[11px] font-semibold text-ink-muted"
            : "block text-xs font-medium text-ink-muted"
        }
      >
        কুপন কোড (SHUDDHO10 / FREEDEL)
      </label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          value={couponInput}
          onChange={(e) => setCouponInput(e.target.value)}
          placeholder="কুপন লিখুন"
          className={compact ? "min-h-[44px] min-w-0 flex-1 bg-white" : "min-h-[44px] min-w-0 flex-1"}
        />
        <Button
          type="submit"
          size={compact ? "sm" : "default"}
          variant="outline"
          disabled={couponLoading}
          className={compact ? "min-h-[44px] shrink-0 px-4" : "min-h-[44px] shrink-0"}
        >
          প্রয়োগ
        </Button>
      </div>
      {couponMsg && (
        <p className={`text-xs ${couponMsg.ok ? "text-forest" : "text-ochre"}`}>
          {couponMsg.text}
        </p>
      )}
      {appliedCoupon && (
        <div
          className={`flex items-center justify-between rounded-md border border-forest/20 ${
            compact ? "bg-white pl-2.5" : "bg-paper pl-3"
          } pr-1 py-0.5 text-xs text-forest`}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Tag className="h-3.5 w-3.5" />
            {appliedCoupon} সক্রিয়
          </span>
          <button
            type="button"
            aria-label="কুপন সরান"
            onClick={() => {
              removeCoupon();
              setCouponMsg(null);
            }}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </form>
  );
}
