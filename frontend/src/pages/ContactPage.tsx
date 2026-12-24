import { useState } from "react";
import { CheckCircle2, Clock, Mail, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSent(true);
    setName("");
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
                  বাড়ি ১৮, রোড ৪, ধানমন্ডি, ঢাকা-১২০৫
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
              <div>
                <h2 className="font-display text-sm font-bold text-ink">ফোন</h2>
                <p className="mt-0.5 text-sm text-ink-muted">+৮৮০ ১৭১২-৩৪৫৬৭৮</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
              <div>
                <h2 className="font-display text-sm font-bold text-ink">ইমেইল</h2>
                <p className="mt-0.5 text-sm text-ink-muted">hello@shuddhobazar.com</p>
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
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="font-display text-lg font-bold text-ink">বার্তা পাঠান</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">আপনার নাম *</label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="নাম লিখুন"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">ইমেইল *</label>
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink">বার্তা *</label>
                  <textarea
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="আপনার প্রশ্ন বা মতামত লিখুন..."
                    required
                    className="w-full rounded-md border border-[#19674D]/75 bg-mint-fine-grid px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 focus-visible:border-forest transition-colors"
                  />
                </div>

                <Button type="submit" size="lg">
                  বার্তা পাঠান
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
