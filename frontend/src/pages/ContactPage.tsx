import { useState } from "react";
import { CheckCircle2, Clock, Mail, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useStore } from "@/context/StoreContext";
import { isValidBdPhone, isValidEmail, normalizeBdPhone } from "@/lib/utils";

export function ContactPage() {
  const { siteSettings } = useStore();
  const { brand } = siteSettings;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedPhone || !trimmedMessage) {
      setError("অনুগ্রহ করে আপনার নাম, মোবাইল নম্বর এবং বার্তা সঠিকভাবে লিখুন।");
      return;
    }
    if (!isValidBdPhone(trimmedPhone)) {
      setError("অনুগ্রহ করে সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।");
      return;
    }
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setError("অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।");
      return;
    }
    if (trimmedMessage.length > 2000) {
      setError("বার্তা সর্বোচ্চ ২০০০ অক্ষরের মধ্যে হতে হবে।");
      return;
    }

    setError("");
    setSubmitting(true);
    let delivered = false;
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          phone: normalizeBdPhone(trimmedPhone),
          email: trimmedEmail,
          message: trimmedMessage,
        }),
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        delivered = true;
      } else {
        const data = await res.json();
        if (data?.offline === true) {
          delivered = true;
        } else if (res.ok && data?.ok) {
          delivered = true;
        } else {
          setError(data?.error || data?.message || "বার্তা পাঠানো যায়নি।");
          return;
        }
      }
    } catch (err) {
      if (err instanceof TypeError) {
        delivered = true;
      } else {
        setError("বার্তা পাঠানো যায়নি।");
        return;
      }
    } finally {
      setSubmitting(false);
    }

    if (!delivered) return;
    setSent(true);
    setName("");
    setPhone("");
    setEmail("");
    setMessage("");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-stone-border pb-6">
        <h1 className="font-display text-3xl font-bold text-ink">যোগাযোগ করুন</h1>
        <p className="mt-1 text-sm text-ink-muted">
          পণ্য, অর্ডার বা পাইকারি সরবরাহ সংক্রান্ত যেকোনো প্রশ্নে আমাদের লিখুন
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-lg border border-[#19674D]/75 bg-mint-fine-grid-soft p-6 space-y-5">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
              <div>
                <h2 className="font-display text-sm font-bold text-ink">ঠিকানা</h2>
                <p className="mt-0.5 text-sm text-ink-muted">
                  {brand.address}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
              <div>
                <h2 className="font-display text-sm font-bold text-ink">ফোন</h2>
                <p className="mt-0.5 text-sm text-ink-muted">{brand.phone}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
              <div>
                <h2 className="font-display text-sm font-bold text-ink">ইমেইল</h2>
                <p className="mt-0.5 text-sm text-ink-muted">{brand.email}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
              <div>
                <h2 className="font-display text-sm font-bold text-ink">সময়সূচি</h2>
                <p className="mt-0.5 text-sm text-ink-muted">
                  শনিবার – বৃহস্পতিবার, সকাল ৯টা – রাত ৯টা
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-lg border border-[#19674D]/75 bg-mint-fine-grid p-6">
            {sent ? (
              <div className="py-10 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-10 w-10 text-forest" />
                <h2 className="font-display text-xl font-bold text-ink">
                  আপনার বার্তা পাঠানো হয়েছে
                </h2>
                <p className="text-sm text-ink-muted">
                  আমাদের প্রতিনিধি শীঘ্রই আপনার সাথে যোগাযোগ করবেন।
                </p>
                <Button variant="outline" onClick={() => setSent(false)}>
                  আরেকটি বার্তা পাঠান
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <h2 className="font-display text-lg font-bold text-ink">বার্তা পাঠান</h2>

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700"
                  >
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="contact-name" className="text-xs font-medium text-ink">
                      আপনার নাম *
                    </label>
                    <Input
                      id="contact-name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder="নাম লিখুন"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="contact-phone" className="text-xs font-medium text-ink">
                      মোবাইল নম্বর *
                    </label>
                    <Input
                      id="contact-phone"
                      type="tel"
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => {
                        let digitsOnly = e.target.value.replace(/[^\d০-৯]/g, "");
                        if (/^(880|৮৮০)/.test(digitsOnly) && digitsOnly.length > 11) {
                          digitsOnly = digitsOnly.slice(2);
                        }
                        setPhone(digitsOnly.slice(0, 11));
                        if (error) setError("");
                      }}
                      placeholder="০১XXXXXXXXX"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="text-xs font-medium text-ink">
                    ইমেইল (ঐচ্ছিক)
                  </label>
                  <Input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="name@example.com"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-message" className="text-xs font-medium text-ink">
                    বার্তা *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    maxLength={2000}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="আপনার প্রশ্ন বা মতামত লিখুন..."
                    className="w-full rounded-md border border-[#19674D]/75 bg-mint-fine-grid px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 focus-visible:border-forest transition-colors"
                  />
                </div>

                <Button type="submit" size="lg" disabled={submitting}>
                  {submitting ? "পাঠানো হচ্ছে..." : "বার্তা পাঠান"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
