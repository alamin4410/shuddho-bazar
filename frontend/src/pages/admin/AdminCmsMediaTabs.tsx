import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Copy, Download, Mail, MessageSquare, Plus, Save, Star, Trash2, Upload } from "lucide-react";
import { useStore, type SiteSettings } from "@/context/StoreContext";
import { adminApi } from "./adminApi";

export function AdminCmsTab({
  siteSettings,
  onSaved,
}: {
  siteSettings: SiteSettings;
  onSaved: () => Promise<void>;
}) {
  const { products } = useStore();
  const [brand, setBrand] = useState(siteSettings.brand);
  const [hero, setHero] = useState(siteSettings.hero);
  const [trustBadges, setTrustBadges] = useState(siteSettings.trustBadges);
  const [promo, setPromo] = useState(siteSettings.promo);
  const [delivery, setDelivery] = useState(siteSettings.delivery);
  const [about, setAbout] = useState(siteSettings.about);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    setBrand(siteSettings.brand);
    setHero(siteSettings.hero);
    setTrustBadges(siteSettings.trustBadges);
    setPromo(siteSettings.promo);
    setDelivery(siteSettings.delivery);
    setAbout(siteSettings.about);
  }, [siteSettings]);

  const saveSection = async (key: string, val: any, label: string) => {
    setSavingKey(key);
    try {
      await adminApi.saveSetting(key, val);
      await onSaved();
      toast.success(`${label} সফলভাবে সেভ হয়েছে!`);
    } catch (err: any) {
      toast.error(err.message || "সেভ করা যায়নি");
    } finally {
      setSavingKey(null);
    }
  };

  const toggleHeroProduct = (id: number) => {
    const current = hero.productIds || [];
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    setHero({ ...hero, productIds: next });
  };

  return (
    <div className="space-y-6">
      {/* Brand & Contact */}
      <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-[#0D3326]">Brand &amp; Contact (ব্র্যান্ড ও ফুটার তথ্য)</h3>
          <button
            type="button"
            disabled={savingKey === "brand"}
            onClick={() => saveSection("brand", brand, "ব্র্যান্ড তথ্য")}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-4 py-2 text-xs font-bold text-white hover:bg-[#175742] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingKey === "brand" ? "সেভ হচ্ছে..." : "Save করুন"}</span>
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-[#0D3326]">
            ব্র্যান্ডের নাম
            <input
              value={brand.name}
              onChange={(e) => setBrand({ ...brand, name: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            ফোন নম্বর
            <input
              value={brand.phone}
              onChange={(e) => setBrand({ ...brand, phone: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            ইমেইল
            <input
              value={brand.email}
              onChange={(e) => setBrand({ ...brand, email: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            ঠিকানা
            <input
              value={brand.address}
              onChange={(e) => setBrand({ ...brand, address: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            ফুটার ট্যাগলাইন
            <input
              value={brand.tagline}
              onChange={(e) => setBrand({ ...brand, tagline: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            কপিরাইট টেক্সট
            <input
              value={brand.copyright}
              onChange={(e) => setBrand({ ...brand, copyright: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
        </div>
      </div>

      {/* Hero Section & Carousel Products */}
      <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-[#0D3326]">Hero Section &amp; Carousel (হোমপেজ ব্যানার)</h3>
          <button
            type="button"
            disabled={savingKey === "hero"}
            onClick={() => saveSection("hero", hero, "হিরো সেকশন")}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-4 py-2 text-xs font-bold text-white hover:bg-[#175742] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingKey === "hero" ? "সেভ হচ্ছে..." : "Save করুন"}</span>
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-[#0D3326]">
            টপ ব্যাজ টেক্সট
            <input
              value={hero.badge}
              onChange={(e) => setHero({ ...hero, badge: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            মূল শিরোনাম
            <input
              value={hero.title}
              onChange={(e) => setHero({ ...hero, title: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326] sm:col-span-2">
            সাবটাইটেল
            <input
              value={hero.subtitle}
              onChange={(e) => setHero({ ...hero, subtitle: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            প্রাইমারি বাটন
            <input
              value={hero.primaryCta}
              onChange={(e) => setHero({ ...hero, primaryCta: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326]">
            সেকেন্ডারি বাটন
            <input
              value={hero.secondaryCta}
              onChange={(e) => setHero({ ...hero, secondaryCta: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="text-xs font-bold text-[#0D3326] sm:col-span-2">
            ব্যানার ছবি URL
            <input
              value={hero.bannerImage}
              onChange={(e) => setHero({ ...hero, bannerImage: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
        </div>
        <div>
          <p className="mb-2 text-xs font-bold text-[#0D3326]">হিরো ক্যারোসেল স্লাইড পণ্য নির্বাচন ({(hero.productIds || []).length}টি নির্বাচিত)</p>
          <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-xl border border-[#19674D]/40 bg-white p-3">
            {products.map((p) => {
              const selected = (hero.productIds || []).includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleHeroProduct(p.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                    selected
                      ? "bg-[#0D3B2C] text-white"
                      : "border border-[#19674D]/40 bg-[#EDF7F3] text-[#0D3326]"
                  }`}
                >
                  {selected ? "✓ " : ""}{p.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4 Trust Badges */}
      <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-[#0D3326]">Trust Badges (হিরো সেকশনের নিচের ৪টি কার্ড)</h3>
          <button
            type="button"
            disabled={savingKey === "trustBadges"}
            onClick={() => saveSection("trustBadges", trustBadges, "ট্রাস্ট ব্যাজ")}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-4 py-2 text-xs font-bold text-white hover:bg-[#175742]"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {trustBadges.map((tb, idx) => (
            <div key={idx} className="rounded-xl border border-[#19674D]/45 bg-white p-3 space-y-2">
              <input
                value={tb.title}
                onChange={(e) => {
                  const next = [...trustBadges];
                  next[idx] = { ...next[idx], title: e.target.value };
                  setTrustBadges(next);
                }}
                placeholder="শিরোনাম"
                className="w-full rounded-lg border border-[#19674D]/40 px-2.5 py-1.5 text-xs font-bold"
              />
              <input
                value={tb.subtitle}
                onChange={(e) => {
                  const next = [...trustBadges];
                  next[idx] = { ...next[idx], subtitle: e.target.value };
                  setTrustBadges(next);
                }}
                placeholder="সাবটাইটেল"
                className="w-full rounded-lg border border-[#19674D]/40 px-2.5 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Promo & Delivery Fees */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold text-[#0D3326]">Promo Banner</h3>
            <button
              type="button"
              disabled={savingKey === "promo"}
              onClick={() => saveSection("promo", promo, "প্রোমো ব্যানার")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-4 py-2 text-xs font-bold text-white hover:bg-[#175742]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save</span>
            </button>
          </div>
          <label className="block text-xs font-bold text-[#0D3326]">
            শিরোনাম
            <input
              value={promo.title}
              onChange={(e) => setPromo({ ...promo, title: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <label className="block text-xs font-bold text-[#0D3326]">
            বিবরণ
            <input
              value={promo.subtitle}
              onChange={(e) => setPromo({ ...promo, subtitle: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-bold text-[#0D3326]">
              কুপন কোড
              <input
                value={promo.couponCode}
                onChange={(e) => setPromo({ ...promo, couponCode: e.target.value.toUpperCase() })}
                className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-bold text-[#0D3326]">
              ব্যানার ছবি URL
              <input
                value={promo.image}
                onChange={(e) => setPromo({ ...promo, image: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
        </div>

        <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold text-[#0D3326]">Delivery &amp; Payment</h3>
            <button
              type="button"
              disabled={savingKey === "delivery"}
              onClick={() => saveSection("delivery", delivery, "ডেলিভারি সেটিংস")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-4 py-2 text-xs font-bold text-white hover:bg-[#175742]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save</span>
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs font-bold text-[#0D3326]">
              ঢাকায় চার্জ (৳)
              <input
                type="number"
                min={0}
                value={delivery.insideDhakaFee}
                onChange={(e) => setDelivery({ ...delivery, insideDhakaFee: Math.max(0, Number(e.target.value) || 0) })}
                className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-bold text-[#0D3326]">
              ঢাকার বাইরে (৳)
              <input
                type="number"
                min={0}
                value={delivery.outsideDhakaFee}
                onChange={(e) => setDelivery({ ...delivery, outsideDhakaFee: Math.max(0, Number(e.target.value) || 0) })}
                className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-bold text-[#0D3326]">
              ফ্রি লিমিট (৳)
              <input
                type="number"
                min={0}
                value={delivery.freeShippingThreshold}
                onChange={(e) => setDelivery({ ...delivery, freeShippingThreshold: Math.max(0, Number(e.target.value) || 0) })}
                className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-bold text-[#0D3326]">
              বিকাশ নম্বর
              <input
                value={delivery.bkashNumber}
                onChange={(e) => setDelivery({ ...delivery, bkashNumber: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-bold text-[#0D3326]">
              নগদ নম্বর
              <input
                value={delivery.nagadNumber}
                onChange={(e) => setDelivery({ ...delivery, nagadNumber: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
        </div>
      </div>

      {/* About Page Editor */}
      <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-[#0D3326]">About Page (আমাদের কথা পেজ)</h3>
          <button
            type="button"
            disabled={savingKey === "about"}
            onClick={() => saveSection("about", about, "আমাদের কথা")}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-4 py-2 text-xs font-bold text-white hover:bg-[#175742]"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>
        </div>
        <label className="block text-xs font-bold text-[#0D3326]">
          শিরোনাম
          <input
            value={about.heading}
            onChange={(e) => setAbout({ ...about, heading: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs font-bold text-[#0D3326]">
          অনুচ্ছেদ ১
          <textarea
            rows={2}
            value={about.storyParagraph1}
            onChange={(e) => setAbout({ ...about, storyParagraph1: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs font-bold text-[#0D3326]">
          অনুচ্ছেদ ২
          <textarea
            rows={2}
            value={about.storyParagraph2}
            onChange={(e) => setAbout({ ...about, storyParagraph2: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
          />
        </label>
      </div>
    </div>
  );
}

export function AdminMediaTab() {
  const [media, setMedia] = useState<{ uploaded: any[]; builtin: any[] }>({ uploaded: [], builtin: [] });
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    try {
      setMedia(await adminApi.getMedia());
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("ফাইল পড়া যায়নি"));
        reader.readAsDataURL(file);
      });
      const res = await adminApi.uploadImage(file.name, dataUrl);
      toast.success(`ছবি আপলোড হয়েছে: ${res.url}`);
      await load();
    } catch (err: any) {
      toast.error(err.message || "আপলোড ব্যর্থ হয়েছে");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(`কপি হয়েছে: ${url}`);
    } catch {
      toast.error("ক্লিপবোর্ডে কপি করা সম্ভব হয়নি");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0D3326]">Media Library (ছবি আপলোড ও গ্যালারি)</h3>
          <p className="text-xs text-[#2A4D40]">নতুন ছবি আপলোড করে URL কপি করুন অথবা পণ্যে ব্যবহার করুন (PNG/JPG/WEBP, সর্বোচ্চ ৪MB)</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#0D3B2C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#175742]">
          <Upload className="h-4 w-4" />
          <span>{uploading ? "আপলোড হচ্ছে..." : "নতুন ছবি আপলোড"}</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFileChange} disabled={uploading} />
        </label>
      </div>

      {media.uploaded.length > 0 && (
        <div>
          <h4 className="mb-3 font-display text-sm font-bold text-[#0D3326]">আপলোডকৃত ছবি ({media.uploaded.length})</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {media.uploaded.map((m) => (
              <div key={m.url} className="overflow-hidden rounded-xl border border-[#19674D]/55 bg-white p-2">
                <img src={m.url} alt={m.filename} className="h-24 w-full rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => copyUrl(m.url)}
                  className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-[#E2F1EC] py-1 text-[11px] font-bold text-[#0D3326] hover:bg-[#CBE5DC]"
                >
                  <Copy className="h-3 w-3" /> কপি URL
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h4 className="mb-3 font-display text-sm font-bold text-[#0D3326]">বিল্ট-ইন HD প্রোডাক্ট গ্যালারি ({media.builtin.length})</h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {media.builtin.map((m) => (
            <div key={m.url} className="overflow-hidden rounded-xl border border-[#19674D]/45 bg-white p-2">
              <img src={m.url} alt={m.filename} className="h-24 w-full rounded-lg object-cover" />
              <p className="mt-1 truncate text-[10px] text-[#2A4D40]">{m.filename}</p>
              <button
                type="button"
                onClick={() => copyUrl(m.url)}
                className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-lg bg-[#E2F1EC] py-1 text-[11px] font-bold text-[#0D3326] hover:bg-[#CBE5DC]"
              >
                <Copy className="h-3 w-3" /> কপি URL
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminInboxReviewsTab() {
  const { products, refreshSiteData } = useStore();
  const [messages, setMessages] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [revProductId, setRevProductId] = useState<number>(products[0]?.id || 1271);
  const [revAuthor, setRevAuthor] = useState("");
  const [revLocation, setRevLocation] = useState("ঢাকা");
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");

  const load = async () => {
    try {
      const [m, r] = await Promise.all([adminApi.getInbox(), adminApi.getReviews()]);
      setMessages(m);
      setReviews(r);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (products.length > 0 && !products.some((p) => p.id === revProductId)) {
      setRevProductId(products[0].id);
    }
  }, [products, revProductId]);

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const author = revAuthor.trim();
    const comment = revComment.trim();
    if (!author || !comment) {
      toast.error("গ্রাহকের নাম এবং মন্তব্য লিখুন");
      return;
    }
    try {
      await adminApi.addReview(revProductId, {
        author,
        location: revLocation.trim() || "ঢাকা",
        rating: revRating,
        comment,
      });
      setRevAuthor("");
      setRevComment("");
      toast.success("নতুন ভেরিফাইড রিভিউ যুক্ত হয়েছে!");
      await Promise.all([load(), refreshSiteData()]);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAddReview}
        className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-3"
      >
        <h3 className="font-display text-base font-bold text-[#0D3326]">+ নতুন ভেরিফাইড রিভিউ যোগ করুন</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <select
            value={revProductId}
            onChange={(e) => setRevProductId(Number(e.target.value))}
            className="h-10 rounded-xl border border-[#19674D]/55 bg-white px-3 text-xs font-bold"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <input
            required
            value={revAuthor}
            onChange={(e) => setRevAuthor(e.target.value)}
            placeholder="গ্রাহকের নাম"
            className="h-10 rounded-xl border border-[#19674D]/55 bg-white px-3 text-xs"
          />
          <input
            value={revLocation}
            onChange={(e) => setRevLocation(e.target.value)}
            placeholder="এলাকা (যেমন: ঢাকা)"
            className="h-10 rounded-xl border border-[#19674D]/55 bg-white px-3 text-xs"
          />
          <select
            value={revRating}
            onChange={(e) => setRevRating(Number(e.target.value))}
            className="h-10 rounded-xl border border-[#19674D]/55 bg-white px-3 text-xs font-bold"
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{n} স্টার</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            required
            value={revComment}
            onChange={(e) => setRevComment(e.target.value)}
            placeholder="গ্রাহকের মন্তব্য লিখুন..."
            className="h-10 flex-1 min-w-[240px] rounded-xl border border-[#19674D]/55 bg-white px-3 text-xs"
          />
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0D3B2C] px-5 text-xs font-bold text-white hover:bg-[#175742]"
          >
            <Plus className="h-3.5 w-3.5" /> রিভিউ যোগ করুন
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-[#19674D]" />
            <h3 className="font-display text-lg font-bold text-[#0D3326]">Contact Inbox ({messages.length})</h3>
          </div>
          {messages.length === 0 ? (
            <p className="text-sm text-[#2A4D40]">কোনো কাস্টমার বার্তা নেই।</p>
          ) : (
            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {messages.map((m) => (
                <div key={m.id} className="rounded-xl border border-[#19674D]/45 bg-white p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#0D3326]">
                      {m.name} ({m.phone}{m.email ? ` • ${m.email}` : ""})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminApi.markInboxRead(m.id, !m.is_read);
                            await load();
                          } catch (err: any) {
                            toast.error(err.message || "আপডেট করা যায়নি");
                          }
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          m.is_read ? "bg-gray-100 text-gray-600" : "bg-[#0D3B2C] text-white"
                        }`}
                      >
                        {m.is_read ? "পঠিত" : "নতুন"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminApi.deleteInbox(m.id);
                            toast.success("বার্তা ডিলিট হয়েছে");
                            await load();
                          } catch (err: any) {
                            toast.error(err.message || "ডিলিট করা যায়নি");
                          }
                        }}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-[#19674D]">{m.subject}</p>
                  <p className="text-xs text-[#2A4D40]">{m.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[#19674D]" />
            <h3 className="font-display text-lg font-bold text-[#0D3326]">Product Reviews ({reviews.length})</h3>
          </div>
          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
            {reviews.map((r) => (
              <div key={r.id} className="rounded-xl border border-[#19674D]/45 bg-white p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#19674D]">{r.productName}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminApi.deleteReview(r.productId, r.id);
                        toast.success("রিভিউ ডিলিট হয়েছে");
                        await Promise.all([load(), refreshSiteData()]);
                      } catch (err: any) {
                        toast.error(err.message || "রিভিউ ডিলিট করা যায়নি");
                      }
                    }}
                    className="text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center gap-1 text-amber-500">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <span className="text-xs font-bold text-[#0D3326]">{r.rating} — {r.author}</span>
                </div>
                <p className="text-xs text-[#2A4D40]">{r.comment}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminBackupTab({ onRestored }: { onRestored?: () => Promise<void> }) {
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [showResetBox, setShowResetBox] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetting, setResetting] = useState(false);

  const handleResetOrders = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    if (confirmText.trim() !== "RESET") {
      setResetError("নিশ্চিত করতে বড় হাতের RESET লিখুন।");
      return;
    }
    if (!resetPassword) {
      setResetError("আপনার বর্তমান সুপার অ্যাডমিন পাসওয়ার্ড লিখুন।");
      return;
    }
    setResetting(true);
    try {
      const res = await adminApi.resetOrders({
        confirmText: confirmText.trim(),
        password: resetPassword,
      });
      setConfirmText("");
      setResetPassword("");
      setShowResetBox(false);
      if (onRestored) await onRestored();
      toast.success(res.message || "সব অর্ডার ও বিক্রির হিসাব রিসেট হয়েছে!");
    } catch (err: any) {
      const msg = err.message || "অর্ডার রিসেট ব্যর্থ হয়েছে";
      setResetError(msg);
      toast.error(msg);
    } finally {
      setResetting(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const data = await adminApi.getBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `shuddho-bazar-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("সম্পূর্ণ ব্যাকআপ ডাউনলোড হয়েছে!");
    } catch (err: any) {
      toast.error(err.message || "ব্যাকআপ ডাউনলোড ব্যর্থ হয়েছে");
    } finally {
      setDownloading(false);
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      await adminApi.restoreBackup(json);
      if (onRestored) await onRestored();
      toast.success("ব্যাকআপ থেকে ক্যাটাগরি, কুপন ও সেটিংস রিস্টোর হয়েছে!");
    } catch (err: any) {
      toast.error(err.message || "বৈধ JSON ব্যাকআপ ফাইল দিন");
    } finally {
      setRestoring(false);
      e.target.value = "";
    }
  };

  return (
    <>
    <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-6 space-y-4">
      <h3 className="font-display text-lg font-bold text-[#0D3326]">Database Backup &amp; Restore</h3>
      <p className="text-sm text-[#2A4D40]">
        সব পণ্য, ক্যাটাগরি, কুপন, অর্ডার এবং সাইট সেটিংস একসাথে JSON ফরম্যাটে ব্যাকআপ ডাউনলোড বা রিস্টোর করুন।
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={downloading}
          onClick={handleDownload}
          className="inline-flex items-center gap-2 rounded-full bg-[#0D3B2C] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#175742] disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          <span>{downloading ? "তৈরি হচ্ছে..." : "সম্পূর্ণ JSON ব্যাকআপ ডাউনলোড"}</span>
        </button>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#19674D]/75 bg-white px-5 py-2.5 text-sm font-bold text-[#0D3326] hover:bg-[#E2F1EC]">
          <Upload className="h-4 w-4" />
          <span>{restoring ? "রিস্টোর হচ্ছে..." : "JSON ব্যাকআপ রিস্টোর করুন"}</span>
          <input type="file" accept="application/json" className="hidden" onChange={handleRestore} disabled={restoring} />
        </label>
      </div>
    </div>

    <div className="mt-6 rounded-2xl border border-red-300 bg-red-50/70 p-6 space-y-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-red-700 mt-0.5" />
        <div className="space-y-1">
          <h3 className="font-display text-lg font-bold text-red-900">Danger Zone — অর্ডার ও বিক্রির হিসাব রিসেট</h3>
          <p className="text-sm text-red-800">
            নতুন করে শুরু করার জন্য সব অর্ডার, অর্ডার আইটেম এবং ড্যাশবোর্ডের মোট বিক্রি ও শীর্ষ বিক্রিত পণ্যের হিসাব (৳০ / ০টি) রিসেট করুন।
            <span className="font-semibold"> পণ্য, ক্যাটাগরি, কুপন, সাইট ডিজাইন (CMS), ছবি, মেসেজ এবং স্টাফ অ্যাকাউন্ট অক্ষত থাকবে।</span>
          </p>
        </div>
      </div>

      {!showResetBox ? (
        <button
          type="button"
          onClick={() => {
            setShowResetBox(true);
            setResetError("");
          }}
          className="inline-flex items-center gap-2 rounded-full border border-red-400 bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700"
        >
          <Trash2 className="h-4 w-4" />
          <span>সব অর্ডার ও বিক্রির হিসাব রিসেট করুন</span>
        </button>
      ) : (
        <form onSubmit={handleResetOrders} className="rounded-xl border border-red-300 bg-white p-4 space-y-3 max-w-lg">
          <p className="text-xs font-semibold text-red-800">
            সতর্কতা: এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না। রিসেট করার আগে উপরের বাটন থেকে JSON ব্যাকআপ ডাউনলোড করে রাখুন।
          </p>
          <div>
            <label className="block text-xs font-bold text-[#0D3326] mb-1">
              নিশ্চিত করতে বড় হাতের <code className="rounded bg-red-100 px-1 py-0.5 text-red-900">RESET</code> লিখুন
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="RESET"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-lg border border-red-300 px-3 py-2 text-sm text-[#0D3326] focus:border-red-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0D3326] mb-1">সুপার অ্যাডমিন পাসওয়ার্ড</label>
            <input
              type="password"
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              placeholder="আপনার বর্তমান পাসওয়ার্ড লিখুন"
              autoComplete="off"
              className="w-full rounded-lg border border-red-300 px-3 py-2 text-sm text-[#0D3326] focus:border-red-600 focus:outline-none"
            />
          </div>
          {resetError && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
              {resetError}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={resetting || confirmText.trim() !== "RESET" || !resetPassword}
              className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>{resetting ? "রিসেট হচ্ছে..." : "চিরতরে রিসেট নিশ্চিত করুন"}</span>
            </button>
            <button
              type="button"
              disabled={resetting}
              onClick={() => {
                setShowResetBox(false);
                setConfirmText("");
                setResetPassword("");
                setResetError("");
              }}
              className="rounded-full border border-[#19674D]/50 bg-white px-4 py-2 text-sm font-bold text-[#0D3326] hover:bg-[#E2F1EC]"
            >
              বাতিল করুন
            </button>
          </div>
        </form>
      )}
    </div>
    </>
  );
}
