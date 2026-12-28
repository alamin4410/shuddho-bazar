import { Check, Copy, MessageCircle, Printer, ShieldCheck, Sprout, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";
import { QrCodeSvg } from "@/components/QrCodeSvg";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";

const PAYMENT_LABELS: Record<string, string> = {
  cod: "ক্যাশ অন ডেলিভারি",
  bkash: "বিকাশ",
  nagad: "নগদ",
  card: "কার্ড পেমেন্ট",
};

export function InvoiceDialog() {
  const { invoiceOrder, setInvoiceOrder, siteSettings } = useStore();
  const [copied, setCopied] = useState(false);

  if (!invoiceOrder) return null;

  const isPaidOnline = invoiceOrder.customer.paymentMethod !== "cod";
  const isCancelled = invoiceOrder.status === "বাতিল";

  const handleCopyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(invoiceOrder.id);
      setCopied(true);
      toast.success(`অর্ডার নম্বর ${invoiceOrder.id} কপি হয়েছে`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("কপি করা সম্ভব হয়নি");
    }
  };

  const whatsappText = encodeURIComponent(
    `${siteSettings.brand.name} — চালানপত্র\nঅর্ডার নম্বর: ${invoiceOrder.id}\nতারিখ: ${invoiceOrder.date}\nগ্রাহক: ${invoiceOrder.customer.name}\nমোট বিল: ${formatBDT(invoiceOrder.total)}\nস্ট্যাটাস: ${invoiceOrder.status}`,
  );
  const whatsappUrl = `https://wa.me/?text=${whatsappText}`;

  return (
    <Dialog open={Boolean(invoiceOrder)} onOpenChange={() => setInvoiceOrder(null)}>
      <DialogContent className="print-invoice-root max-w-2xl border border-[#19674D]/75 bg-mint-fine-grid">
        <DialogHeader className="border-b border-[#19674D]/30 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest text-paper shadow-sm">
                <Sprout className="h-5 w-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle className="text-lg">{siteSettings.brand.name} — চালানপত্র</DialogTitle>
                  {isCancelled ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-700/40 bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-900">
                      <XCircle className="h-3.5 w-3.5 text-red-700" />
                      CANCELLED
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#19674D]/50 bg-[#C1E1D6] px-2.5 py-0.5 text-[11px] font-bold text-[#0D3326]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#19674D]" />
                      VERIFIED ✓
                    </span>
                  )}
                </div>
                <DialogDescription className="mt-1 text-xs text-[#2A4D40]">
                  অর্ডার নম্বর: <span className="font-bold text-ink">{invoiceOrder.id}</span> | তারিখ:{" "}
                  {invoiceOrder.date}
                </DialogDescription>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      isCancelled
                        ? "border-red-700/40 bg-red-50 text-red-800"
                        : "border-[#19674D]/60 bg-mint-fine-grid-soft text-forest"
                    }`}
                  >
                    {invoiceOrder.status}
                  </span>
                  {isPaidOnline && !isCancelled && (
                    <span className="rounded-full border border-emerald-700/40 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                      PAID
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center rounded-lg border border-[#19674D]/50 bg-white p-1.5 shadow-sm">
              <QrCodeSvg value={`SHUDDHO:${invoiceOrder.id}:${invoiceOrder.total}`} size={68} />
              <span className="mt-1 text-[9px] font-bold tracking-wider text-[#2A4D40]">
                {invoiceOrder.id}
              </span>
            </div>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#19674D]/45 bg-mint-fine-grid-soft p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold text-[#2A4D40]">গ্রাহকের তথ্য</p>
            <p className="mt-1 font-bold text-ink">{invoiceOrder.customer.name}</p>
            <p className="text-ink-muted">{invoiceOrder.customer.phone}</p>
            <p className="text-ink-muted">{invoiceOrder.customer.address}</p>
          </div>
          <div>
            <p className="text-xs font-bold text-[#2A4D40]">পেমেন্ট ও ডেলিভারি</p>
            <p className="mt-1 font-semibold text-ink">
              মাধ্যম: {PAYMENT_LABELS[invoiceOrder.customer.paymentMethod] ?? "ক্যাশ অন ডেলিভারি"}
            </p>
            {invoiceOrder.customer.paymentNumber && (
              <p className="text-ink-muted">
                পেমেন্ট নম্বর: {invoiceOrder.customer.paymentNumber}
              </p>
            )}
            {invoiceOrder.customer.paymentTrxId && (
              <p className="text-ink-muted">
                TrxID: <span className="font-semibold text-ink">{invoiceOrder.customer.paymentTrxId}</span>
              </p>
            )}
            <p className="text-ink-muted">
              এলাকা: {invoiceOrder.customer.area === "dhaka" ? "ঢাকার ভেতরে" : "ঢাকার বাইরে"}
            </p>
            {invoiceOrder.courier && (
              <p className="text-ink-muted">
                কুরিয়ার: {invoiceOrder.courier}
                {invoiceOrder.trackingCode ? ` (${invoiceOrder.trackingCode})` : ""}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-md border border-stone-border">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-border bg-surface text-xs text-ink-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">পণ্য</th>
                <th className="px-4 py-2.5 font-medium">পরিমাণ</th>
                <th className="px-4 py-2.5 font-medium text-right">দর</th>
                <th className="px-4 py-2.5 font-medium text-right">মোট</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border">
              {invoiceOrder.items.map((item, idx) => (
                <tr key={`${item.productId}-${idx}`}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-ink">{item.name}</p>
                    <p className="text-xs text-ink-muted">{item.variantLabel}</p>
                  </td>
                  <td className="px-4 py-2.5 text-ink">
                    {toBengaliNumber(item.quantity)}টি
                  </td>
                  <td className="px-4 py-2.5 text-right text-ink-muted">
                    {formatBDT(item.unitPrice)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-medium text-ink">
                    {formatBDT(item.unitPrice * item.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between text-ink-muted">
            <span>উপ-মোট</span>
            <span>{formatBDT(invoiceOrder.subtotal)}</span>
          </div>
          {invoiceOrder.discount > 0 && (
            <div className="flex justify-between text-ochre">
              <span>কুপন ছাড় ({invoiceOrder.coupon})</span>
              <span>-{formatBDT(invoiceOrder.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-ink-muted">
            <span>ডেলিভারি চার্জ</span>
            <span>{invoiceOrder.shipping === 0 ? "ফ্রি" : formatBDT(invoiceOrder.shipping)}</span>
          </div>
          <div className="flex justify-between border-t border-stone-border pt-2 font-display text-base font-bold text-ink">
            <span>সর্বমোট পরিশোধযোগ্য</span>
            <span className="text-forest">{formatBDT(invoiceOrder.total)}</span>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleCopyOrderId} className="min-h-[44px]">
              {copied ? <Check className="h-3.5 w-3.5 text-forest" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "কপি হয়েছে" : "অর্ডার নম্বর কপি"}</span>
            </Button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#19674D]/75 bg-mint-fine-grid-soft px-3.5 text-xs font-bold text-ink hover:bg-[#C1E1D6] transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#19674D]" />
              <span>WhatsApp-এ পাঠান</span>
            </a>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setInvoiceOrder(null)} className="min-h-[44px]">
              বন্ধ করুন
            </Button>
            <Button onClick={() => window.print()} className="min-h-[44px]">
              <Printer className="h-4 w-4" />
              <span>প্রিন্ট / PDF</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
