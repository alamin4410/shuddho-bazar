import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { PRODUCTS, type Product } from "@/data/products";
import { normalizeBdPhone, toBengaliNumber } from "@/lib/utils";

export interface CartItem {
  productId: number;
  variantLabel: string;
  quantity: number;
}

export interface OrderItem {
  productId: number;
  name: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  thumbnail: string;
}

export interface OrderCustomer {
  name: string;
  phone: string;
  email?: string;
  address: string;
  division?: string;
  district?: string;
  upazila?: string;
  union?: string;
  area: "dhaka" | "outside";
  paymentMethod: "cod" | "bkash" | "nagad" | "card";
  paymentNumber?: string;
  paymentTrxId?: string;
  note?: string;
}

export type OrderStatus = "প্রক্রিয়াধীন" | "পাঠানো হয়েছে" | "ডেলিভারি সম্পন্ন" | "বাতিল";

export interface OrderTimelineEvent {
  step: string;
  time: string;
  detail: string;
  done: boolean;
}

export interface CustomerProfile {
  name: string;
  phone: string;
  email: string;
}

export interface SavedAddress {
  id: string;
  label: "বাসা" | "অফিস" | "অন্যান্য";
  street: string;
  divisionId?: string;
  districtId?: string;
  upazilaId?: string;
  unionId?: string;
  divisionBn?: string;
  districtBn?: string;
  upazilaBn?: string;
  unionBn?: string;
  area: "dhaka" | "outside";
  isDefault: boolean;
}

export interface Order {
  id: string;
  date: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon?: string | null;
  customer: OrderCustomer;
  courier?: string;
  trackingCode?: string;
  estimatedDelivery?: string;
  timeline?: OrderTimelineEvent[];
}

export interface CouponRule {
  code: string;
  type: "percent" | "free_shipping";
  value: number;
}

export interface SiteCategory {
  slug: string;
  name: string;
  icon: string;
  sort_order: number;
  active: boolean;
}

export interface SiteSettings {
  brand: {
    name: string;
    tagline: string;
    phone: string;
    email: string;
    address: string;
    copyright: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    productIds: number[];
    bannerImage: string;
  };
  trustBadges: Array<{ title: string; subtitle: string }>;
  promo: {
    title: string;
    subtitle: string;
    couponCode: string;
    image: string;
  };
  delivery: {
    insideDhakaFee: number;
    outsideDhakaFee: number;
    freeShippingThreshold: number;
    bkashNumber: string;
    nagadNumber: string;
  };
  about: {
    heading: string;
    subheading: string;
    storyTitle: string;
    storyParagraph1: string;
    storyParagraph2: string;
  };
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brand: {
    name: "শুদ্ধ বাজার",
    tagline: "প্রান্তিক খামারি ও উৎপাদকদের কাছ থেকে সরাসরি সংগৃহীত খাঁটি ও প্রাকৃতিক খাদ্যপণ্য।",
    phone: "+৮৮০ ১৭১২-৩৪৫৬৭৮",
    email: "hello@shuddhobazar.com",
    address: "বাড়ি ১৮, রোড ৪, ধানমন্ডি, ঢাকা-১২০৫",
    copyright: "© ২০২৬ শুদ্ধ বাজার। সর্বস্বত্ব সংরক্ষিত।",
  },
  hero: {
    badge: "প্রাকৃতিক পণ্য সেরা",
    title: "সুস্থতার জন্য প্রকৃতির উপহার",
    subtitle: "বিশুদ্ধ মধু, প্রাকৃতিক উপাদান — সুস্থ থাকুন, সবসময়।",
    primaryCta: "এখনই কিনুন",
    secondaryCta: "আমাদের সম্পর্কে",
    productIds: [1058, 38, 62, 106, 1271, 132],
    bannerImage: "/images/hero-honey-ghee.webp",
  },
  trustBadges: [
    { title: "নিরাপদ ও বিশুদ্ধ", subtitle: "খাঁটি পণ্য" },
    { title: "দ্রুত ডেলিভারি", subtitle: "সারা দেশে" },
    { title: "সেরা সাপোর্ট", subtitle: "সব সময়" },
    { title: "বিশেষ অফার", subtitle: "নিয়মিত" },
  ],
  promo: {
    title: "প্রথম অর্ডারে ১০% ছাড় পান",
    subtitle: "কোড SHUDDHO10 সক্রিয় করে বিশেষ অফার উপভোগ করুন।",
    couponCode: "SHUDDHO10",
    image: "/images/hd/honey-1.jpg",
  },
  delivery: {
    insideDhakaFee: 60,
    outsideDhakaFee: 120,
    freeShippingThreshold: 1500,
    bkashNumber: "01712-345678",
    nagadNumber: "01712-345678",
  },
  about: {
    heading: "প্রান্তিক খামারিদের পরিশ্রম ও খাঁটি স্বাদের সেতুবন্ধন",
    subheading: "শুদ্ধ বাজারের যাত্রা শুরু হয়েছে একটি সহজ বিশ্বাস থেকে — প্রতিটি পরিবারের পাতে নিরাপদ ও ভেজালমুক্ত খাবার পৌঁছে দেওয়া।",
    storyTitle: "কেন শুদ্ধ বাজার?",
    storyParagraph1: "শুদ্ধ বাজারের যাত্রা শুরু হয়েছে একটি সহজ বিশ্বাস থেকে — প্রতিটি পরিবারের পাতে নিরাপদ ও ভেজালমুক্ত খাবার পৌঁছে দেওয়া। আমরা কোনো মধ্যস্বত্বভোগী ছাড়া সরাসরি কৃষক ও খামারিদের কাছ থেকে পণ্য সংগ্রহ করি।",
    storyParagraph2: "সিরাজগঞ্জ ও পাবনার গাওয়া ঘি, সুন্দরবনের মৌয়ালদের সংগৃহীত মধু, রাজশাহীর কাঠের ঘানি ভাঙা সরিষার তেল এবং সিলেটের বাগানের সতেজ চা আমাদের প্রতিটি পণ্যে প্রকৃতির আসল ঘ্রাণ ধরে রাখে।",
  },
};

export const DEFAULT_CATEGORIES: SiteCategory[] = [
  { slug: "ghee", name: "খাঁটি ঘি", icon: "Droplets", sort_order: 1, active: true },
  { slug: "oil", name: "ঘানি ভাঙা তেল", icon: "Sprout", sort_order: 2, active: true },
  { slug: "honey", name: "প্রাকৃতিক মধু", icon: "Sparkles", sort_order: 3, active: true },
  { slug: "dates", name: "খেজুর", icon: "Leaf", sort_order: 4, active: true },
  { slug: "nuts", name: "বাদাম ও বীজ", icon: "Nut", sort_order: 5, active: true },
  { slug: "herbs", name: "ভেষজ ও চা", icon: "Leaf", sort_order: 6, active: true },
  { slug: "spices", name: "খাঁটি মসলা", icon: "Flame", sort_order: 7, active: true },
  { slug: "wellness", name: "সুস্থতা", icon: "HeartPulse", sort_order: 8, active: true },
];

interface StoreContextValue {
  products: Product[];
  categories: SiteCategory[];
  siteSettings: SiteSettings;
  refreshSiteData: () => Promise<void>;
  cart: CartItem[];
  wishlist: number[];
  orders: Order[];
  profile: CustomerProfile;
  addresses: SavedAddress[];
  loyaltyPoints: number;
  appliedCoupon: string | null;
  appliedCouponRule: CouponRule | null;
  couponLoading: boolean;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  invoiceOrder: Order | null;
  setInvoiceOrder: (order: Order | null) => void;
  addToCart: (productId: number, variantLabel?: string, quantity?: number, openDrawer?: boolean) => void;
  updateQuantity: (productId: number, variantLabel: string, quantity: number) => void;
  removeFromCart: (productId: number, variantLabel: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: number) => void;
  isWishlisted: (productId: number) => boolean;
  applyCoupon: (code: string) => Promise<{ ok: boolean; message: string }>;
  removeCoupon: () => void;
  cartCount: number;
  subtotal: number;
  discount: number;
  getShippingFee: (area?: "dhaka" | "outside") => number;
  placeOrder: (customer: OrderCustomer) => Promise<Order>;
  reorderOrder: (orderId: string) => number;
  cancelOrder: (orderId: string) => Promise<boolean>;
  syncOrder: (order: Order) => void;
  updateProfile: (next: CustomerProfile) => void;
  saveAddress: (addr: Omit<SavedAddress, "id"> & { id?: string }) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
}

const CART_KEY = "shuddho_cart";
const WISHLIST_KEY = "shuddho_wishlist";
const ORDERS_KEY = "shuddho_orders";
const COUPON_KEY = "shuddho_coupon";
const COUPON_RULE_KEY = "shuddho_coupon_rule";
const PROFILE_KEY = "shuddho_profile";
const ADDRESSES_KEY = "shuddho_addresses";

const MAX_ITEM_QTY = 999;

const DEFAULT_COUPON_RULES: Record<string, CouponRule> = {
  SHUDDHO10: { code: "SHUDDHO10", type: "percent", value: 10 },
  FREEDEL: { code: "FREEDEL", type: "free_shipping", value: 0 },
};
const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  "প্রক্রিয়াধীন",
  "পাঠানো হয়েছে",
  "ডেলিভারি সম্পন্ন",
  "বাতিল",
]);
const VALID_ADDRESS_LABELS = new Set(["বাসা", "অফিস", "অন্যান্য"]);

const DEFAULT_PROFILE: CustomerProfile = {
  name: "রাশেদুল করিম",
  phone: "01712-345678",
  email: "rashed@example.com",
};

const DEFAULT_ADDRESSES: SavedAddress[] = [
  {
    id: "addr-1",
    label: "বাসা",
    street: "বাড়ি ১৪, রোড ৬, সাভার, ঢাকা-১৩৪০",
    divisionId: "6",
    districtId: "47",
    upazilaId: "365",
    unionId: "3271",
    divisionBn: "ঢাকা",
    districtBn: "ঢাকা",
    upazilaBn: "সাভার",
    unionBn: "সাভার",
    area: "dhaka",
    isDefault: true,
  },
];

const SEEDED_ORDER: Order = {
  id: "ORD-1042",
  date: "১৮ ডিসেম্বর, ২০২৬",
  status: "ডেলিভারি সম্পন্ন",
  courier: "Steadfast Express",
  trackingCode: "SF-BD-894210",
  estimatedDelivery: "ডেলিভারি সম্পন্ন (২০ ডিসেম্বর, ২০২৬)",
  timeline: [
    { step: "অর্ডার গৃহীত", time: "১৮ ডিসেম্বর, ১০:১৫ AM", detail: "আপনার অর্ডার সফলভাবে নিশ্চিত হয়েছে", done: true },
    { step: "প্রস্তুত হচ্ছে", time: "১৮ ডিসেম্বর, ০২:৩০ PM", detail: "মান যাচাই ও ইকো-ফ্রেন্ডলি প্যাকেজিং সম্পন্ন", done: true },
    { step: "কুরিয়ারে হস্তান্তর", time: "১৯ ডিসেম্বর, ০৯:৪৫ AM", detail: "Steadfast Express হাব-এ প্রেরণ করা হয়েছে", done: true },
    { step: "ডেলিভারি সম্পন্ন", time: "২০ ডিসেম্বর, ০৩:১০ PM", detail: "গ্রাহকের ঠিকানায় নিরাপদে পৌঁছে দেওয়া হয়েছে", done: true },
  ],
  items: [
    {
      productId: 1058,
      name: "পাবনা ডেইরি বিশুদ্ধ ঘি",
      variantLabel: "৫০০ গ্রাম",
      quantity: 1,
      unitPrice: 560,
      thumbnail: "/images/hd/ghee-hd-1.jpg",
    },
    {
      productId: 1271,
      name: "প্রিমিয়াম চা - 1KG",
      variantLabel: "১ কেজি",
      quantity: 2,
      unitPrice: 500,
      thumbnail: "/images/hd/tea-jar-1.jpg",
    },
  ],
  subtotal: 1560,
  discount: 156,
  shipping: 60,
  total: 1464,
  coupon: "SHUDDHO10",
  customer: {
    name: "রাশেদুল করিম",
    phone: "01711223344",
    email: "rashed@example.com",
    address: "বাড়ি ১৪, রোড ৬, ধানমন্ডি, ঢাকা-১২০৫",
    area: "dhaka",
    paymentMethod: "bkash",
  },
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readStorage<T>(
  key: string,
  fallback: T,
  validator: (parsed: unknown) => T | null,
): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    const validated = validator(parsed);
    return validated === null ? fallback : validated;
  } catch {
    return fallback;
  }
}

function validateCart(parsed: unknown): CartItem[] | null {
  if (!Array.isArray(parsed)) return null;
  return parsed.filter((item): item is CartItem => {
    if (!isPlainObject(item)) return false;
    if (typeof item.productId !== "number" || !Number.isInteger(item.productId) || item.productId <= 0) {
      return false;
    }
    if (typeof item.variantLabel !== "string" || !item.variantLabel.trim()) return false;
    if (typeof item.quantity !== "number" || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_ITEM_QTY) {
      return false;
    }
    return true;
  });
}

function validateWishlist(parsed: unknown): number[] | null {
  if (!Array.isArray(parsed)) return null;
  return parsed.filter(
    (id): id is number => typeof id === "number" && Number.isInteger(id) && id > 0,
  );
}

function validateProfile(parsed: unknown): CustomerProfile | null {
  if (!isPlainObject(parsed)) return null;
  if (
    typeof parsed.name !== "string" ||
    typeof parsed.phone !== "string" ||
    typeof parsed.email !== "string"
  ) {
    return null;
  }
  return {
    name: parsed.name,
    phone: parsed.phone,
    email: parsed.email,
  };
}

function validateAddresses(parsed: unknown): SavedAddress[] | null {
  if (!Array.isArray(parsed)) return null;
  const valid = parsed
    .filter((a): a is SavedAddress => {
      if (!isPlainObject(a)) return false;
      if (typeof a.id !== "string" || !a.id.trim()) return false;
      if (typeof a.label !== "string" || !VALID_ADDRESS_LABELS.has(a.label)) return false;
      if (typeof a.street !== "string" || !a.street.trim()) return false;
      if (a.area !== "dhaka" && a.area !== "outside") return false;
      return true;
    })
    .map((a) => {
      if (a.id === "addr-1" && !a.divisionId) {
        return {
          ...DEFAULT_ADDRESSES[0],
          ...a,
          divisionId: DEFAULT_ADDRESSES[0].divisionId,
          districtId: DEFAULT_ADDRESSES[0].districtId,
          upazilaId: DEFAULT_ADDRESSES[0].upazilaId,
          unionId: DEFAULT_ADDRESSES[0].unionId,
        };
      }
      return a;
    });
  return valid.length > 0 ? valid : DEFAULT_ADDRESSES;
}

function validateOrders(parsed: unknown): Order[] | null {
  if (!Array.isArray(parsed)) return null;
  const valid = parsed.filter((o): o is Order => {
    if (!isPlainObject(o)) return false;
    if (typeof o.id !== "string" || !o.id.trim()) return false;
    if (typeof o.date !== "string") return false;
    if (typeof o.status !== "string" || !VALID_ORDER_STATUSES.has(o.status as OrderStatus)) {
      return false;
    }
    if (!Array.isArray(o.items) || o.items.length === 0) return false;
    const validItems = o.items.every(
      (it) =>
        isPlainObject(it) &&
        typeof it.productId === "number" &&
        Number.isFinite(it.productId) &&
        typeof it.name === "string" &&
        typeof it.variantLabel === "string" &&
        typeof it.quantity === "number" &&
        Number.isFinite(it.quantity) &&
        it.quantity >= 1 &&
        typeof it.unitPrice === "number" &&
        Number.isFinite(it.unitPrice),
    );
    if (!validItems) return false;
    if (
      typeof o.subtotal !== "number" ||
      !Number.isFinite(o.subtotal) ||
      typeof o.discount !== "number" ||
      !Number.isFinite(o.discount) ||
      typeof o.shipping !== "number" ||
      !Number.isFinite(o.shipping) ||
      typeof o.total !== "number" ||
      !Number.isFinite(o.total)
    ) {
      return false;
    }
    if (!isPlainObject(o.customer)) return false;
    if (
      typeof o.customer.name !== "string" ||
      typeof o.customer.phone !== "string" ||
      typeof o.customer.address !== "string"
    ) {
      return false;
    }
    return true;
  });
  return valid.length > 0 ? valid : [SEEDED_ORDER];
}

function deduplicateOrders(list: Order[]): Order[] {
  const seen = new Set<string>();
  const out: Order[] = [];
  for (const o of list) {
    if (!seen.has(o.id)) {
      seen.add(o.id);
      out.push(o);
    }
  }
  return out;
}

function validateCouponRule(parsed: unknown): CouponRule | null {
  if (!isPlainObject(parsed)) return null;
  if (typeof parsed.code !== "string" || !parsed.code.trim()) return null;
  if (parsed.type !== "percent" && parsed.type !== "free_shipping") return null;
  if (typeof parsed.value !== "number" || !Number.isFinite(parsed.value) || parsed.value < 0) {
    return null;
  }
  return {
    code: parsed.code.trim().toUpperCase(),
    type: parsed.type,
    value: parsed.value,
  };
}

function validateCoupon(parsed: unknown): string | null {
  if (typeof parsed !== "string") return null;
  const upper = parsed.trim().toUpperCase();
  return DEFAULT_COUPON_RULES[upper] ? upper : null;
}

function readInitialCouponRule(): CouponRule | null {
  const rule = readStorage<CouponRule | null>(COUPON_RULE_KEY, null, validateCouponRule);
  if (rule) return rule;
  const legacyCode = readStorage<string | null>(COUPON_KEY, null, validateCoupon);
  return legacyCode ? DEFAULT_COUPON_RULES[legacyCode] ?? null : null;
}

export function getVariantPrice(product: Product, variantLabel: string): number {
  const variant = product.variants.find((v) => v.label === variantLabel);
  return variant ? variant.price : product.price;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [categories, setCategories] = useState<SiteCategory[]>(DEFAULT_CATEGORIES);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const refreshSiteData = async () => {
    try {
      const [prodRes, catRes, setRes] = await Promise.all([
        fetch("/api/products"),
        fetch("/api/admin/categories"),
        fetch("/api/admin/settings"),
      ]);
      if (prodRes.ok) {
        const pd = await prodRes.json();
        if (!pd?.offline && Array.isArray(pd?.products) && pd.products.length > 0) {
          const liveProducts: Product[] = pd.products;
          setProducts(liveProducts);
          setCart((prev) =>
            prev.filter((item) => {
              const match = liveProducts.find((p) => p.id === item.productId);
              return Boolean(match && match.in_stock);
            }),
          );
        }
      }
      if (catRes.ok) {
        const cd = await catRes.json();
        if (!cd?.offline && Array.isArray(cd) && cd.length > 0) {
          setCategories(cd);
        }
      }
      if (setRes.ok) {
        const sd = await setRes.json();
        if (!sd?.offline && sd?.brand) {
          setSiteSettings((prev) => ({
            brand: { ...prev.brand, ...sd.brand },
            hero: { ...prev.hero, ...sd.hero },
            trustBadges: Array.isArray(sd.trustBadges) && sd.trustBadges.length > 0 ? sd.trustBadges : prev.trustBadges,
            promo: { ...prev.promo, ...sd.promo },
            delivery: { ...prev.delivery, ...sd.delivery },
            about: { ...prev.about, ...sd.about },
          }));
        }
      }
      if (appliedCouponRule?.code) {
        const cpRes = await fetch("/api/coupons/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: appliedCouponRule.code }),
        });
        const ct = cpRes.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const cpData = await cpRes.json().catch(() => null);
          if (cpData && cpData.offline !== true) {
            if (cpRes.ok && cpData.ok && cpData.coupon) {
              const couponType = cpData.coupon.type === "free_shipping" ? "free_shipping" : "percent";
              setAppliedCouponRule({
                code: String(cpData.coupon.code).trim().toUpperCase(),
                type: couponType,
                value: Math.max(0, Number(cpData.coupon.value) || 0),
              });
            } else if (cpRes.status === 404 || cpRes.status === 400) {
              setAppliedCouponRule(null);
            }
          }
        }
      }
    } catch {
      // keep static fallback when offline
    }
  };

  useEffect(() => {
    void refreshSiteData();
  }, []);

  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(CART_KEY, [], validateCart),
  );
  const [wishlist, setWishlist] = useState<number[]>(() =>
    readStorage<number[]>(WISHLIST_KEY, [], validateWishlist),
  );
  const [orders, setOrders] = useState<Order[]>(() => {
    const stored = readStorage<Order[]>(ORDERS_KEY, [SEEDED_ORDER], validateOrders);
    const normalized = stored.map((o) =>
      o.id === SEEDED_ORDER.id
        ? {
            ...SEEDED_ORDER,
            ...o,
            shipping: SEEDED_ORDER.shipping,
            total: SEEDED_ORDER.total,
            customer: SEEDED_ORDER.customer,
            courier: o.courier || SEEDED_ORDER.courier,
            trackingCode: o.trackingCode || SEEDED_ORDER.trackingCode,
            estimatedDelivery: o.estimatedDelivery || SEEDED_ORDER.estimatedDelivery,
            timeline: o.timeline && o.timeline.length > 0 ? o.timeline : SEEDED_ORDER.timeline,
          }
        : o,
    );
    return deduplicateOrders(normalized);
  });
  const [profile, setProfile] = useState<CustomerProfile>(() =>
    readStorage<CustomerProfile>(PROFILE_KEY, DEFAULT_PROFILE, validateProfile),
  );
  const [addresses, setAddresses] = useState<SavedAddress[]>(() =>
    readStorage<SavedAddress[]>(ADDRESSES_KEY, DEFAULT_ADDRESSES, validateAddresses),
  );
  const [appliedCouponRule, setAppliedCouponRule] = useState<CouponRule | null>(readInitialCouponRule);
  const appliedCoupon = appliedCouponRule?.code ?? null;
  const [couponLoading, setCouponLoading] = useState(false);
  const cartEpochRef = useRef(0);
  const couponInFlightRef = useRef(false);
  const cancellingSetRef = useRef(new Set<string>());
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore storage errors
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // ignore storage errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(COUPON_KEY, JSON.stringify(appliedCoupon));
      if (appliedCouponRule) {
        localStorage.setItem(COUPON_RULE_KEY, JSON.stringify(appliedCouponRule));
      } else {
        localStorage.removeItem(COUPON_RULE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [appliedCoupon, appliedCouponRule]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(ADDRESSES_KEY, JSON.stringify(addresses));
    } catch {
      // ignore storage errors
    }
  }, [addresses]);

  const addToCart = (
    productId: number,
    variantLabel?: string,
    quantity = 1,
    openDrawer = true,
  ) => {
    if (!Number.isFinite(quantity) || quantity <= 0) return;
    const safeQty = Math.min(MAX_ITEM_QTY, Math.floor(quantity));
    if (safeQty < 1) return;

    const product = products.find((p) => p.id === productId);
    if (!product || !product.in_stock) return;

    const resolvedVariant =
      variantLabel || product.default_variant || product.variants[0]?.label || "স্ট্যান্ডার্ড";

    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === productId && item.variantLabel === resolvedVariant,
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(MAX_ITEM_QTY, next[idx].quantity + safeQty),
        };
        return next;
      }
      return [...prev, { productId, variantLabel: resolvedVariant, quantity: safeQty }];
    });

    if (openDrawer) {
      setIsCartOpen(true);
    }
  };

  const updateQuantity = (productId: number, variantLabel: string, quantity: number) => {
    if (!Number.isFinite(quantity)) return;
    const safeQty = Math.floor(quantity);
    if (safeQty <= 0) {
      removeFromCart(productId, variantLabel);
      return;
    }
    const clampedQty = Math.min(MAX_ITEM_QTY, safeQty);
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantLabel === variantLabel
          ? { ...item, quantity: clampedQty }
          : item,
      ),
    );
  };

  const removeFromCart = (productId: number, variantLabel: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variantLabel === variantLabel)),
    );
  };

  const clearCart = () => {
    cartEpochRef.current += 1;
    setCart([]);
    setAppliedCouponRule(null);
  };

  const toggleWishlist = (productId: number) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  };

  const isWishlisted = (productId: number) => wishlist.includes(productId);

  const applyCoupon = async (code: string): Promise<{ ok: boolean; message: string }> => {
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      return { ok: false, message: "অনুগ্রহ করে কুপন কোড লিখুন।" };
    }
    if (couponInFlightRef.current) {
      return { ok: false, message: "অনুগ্রহ করে অপেক্ষা করুন..." };
    }

    const startEpoch = cartEpochRef.current;
    couponInFlightRef.current = true;
    setCouponLoading(true);
    let shouldFallback = false;

    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normalized }),
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        shouldFallback = true;
      } else {
        const data = await res.json();
        if (data?.offline === true) {
          shouldFallback = true;
        } else if (res.ok && data?.ok && data?.coupon && typeof data.coupon.code === "string") {
          const codeUpper = data.coupon.code.trim().toUpperCase();
          const couponType =
            data.coupon.type === "free_shipping"
              ? "free_shipping"
              : data.coupon.type === "percent"
                ? "percent"
                : null;
          if (!codeUpper || !couponType) {
            return { ok: false, message: "অবৈধ কুপন তথ্য।" };
          }
          if (cartEpochRef.current !== startEpoch) {
            return { ok: false, message: "কার্ট পরিবর্তন হওয়ায় কুপন প্রয়োগ বাতিল হয়েছে।" };
          }
          const value = Math.max(0, Number(data.coupon.value) || 0);
          setAppliedCouponRule({ code: codeUpper, type: couponType, value });
          return {
            ok: true,
            message:
              couponType === "free_shipping"
                ? `${codeUpper} প্রয়োগ হয়েছে — ডেলিভারি চার্জ ফ্রি।`
                : `${codeUpper} প্রয়োগ হয়েছে — ${toBengaliNumber(value)}% ছাড়।`,
          };
        } else {
          return {
            ok: false,
            message:
              data?.message ||
              data?.error ||
              "সঠিক কুপন কোড নয়। ব্যবহার করুন: SHUDDHO10 অথবা FREEDEL",
          };
        }
      }
    } catch (err) {
      if (err instanceof TypeError) {
        shouldFallback = true;
      } else {
        return { ok: false, message: "কুপন যাচাই করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।" };
      }
    } finally {
      couponInFlightRef.current = false;
      setCouponLoading(false);
    }

    if (!shouldFallback) {
      return { ok: false, message: "কুপন যাচাই করা যায়নি।" };
    }
    if (cartEpochRef.current !== startEpoch) {
      return { ok: false, message: "কার্ট পরিবর্তন হওয়ায় কুপন প্রয়োগ বাতিল হয়েছে।" };
    }

    const localRule = DEFAULT_COUPON_RULES[normalized];
    if (localRule) {
      setAppliedCouponRule(localRule);
      return {
        ok: true,
        message:
          localRule.type === "free_shipping"
            ? `${localRule.code} প্রয়োগ হয়েছে — ডেলিভারি চার্জ ফ্রি।`
            : `${localRule.code} প্রয়োগ হয়েছে — ${toBengaliNumber(localRule.value)}% ছাড়।`,
      };
    }
    return { ok: false, message: "সঠিক কুপন কোড নয়। ব্যবহার করুন: SHUDDHO10 অথবা FREEDEL" };
  };

  const removeCoupon = () => {
    cartEpochRef.current += 1;
    setAppliedCouponRule(null);
  };

  const cartCount = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const exists = products.some((p) => p.id === item.productId);
        return exists ? sum + item.quantity : sum;
      }, 0),
    [cart, products],
  );

  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return sum;
      return sum + getVariantPrice(product, item.variantLabel) * item.quantity;
    }, 0);
  }, [cart, products]);

  const discount = useMemo(() => {
    if (!appliedCouponRule) return 0;
    if (appliedCouponRule.type === "percent") {
      const pct = Math.min(100, Math.max(0, appliedCouponRule.value));
      return Math.round(subtotal * (pct / 100));
    }
    return 0;
  }, [appliedCouponRule, subtotal]);

  const getShippingFee = (area: "dhaka" | "outside" = "dhaka") => {
    if (cart.length === 0) return 0;
    const netSubtotal = Math.max(0, subtotal - discount);
    const freeLimit = Number(siteSettings.delivery?.freeShippingThreshold ?? 1500);
    const insideFee = Number(siteSettings.delivery?.insideDhakaFee ?? 60);
    const outsideFee = Number(siteSettings.delivery?.outsideDhakaFee ?? 120);
    if (appliedCouponRule?.type === "free_shipping" || netSubtotal >= freeLimit) return 0;
    return area === "dhaka" ? insideFee : outsideFee;
  };

  const placeOrder = async (customer: OrderCustomer): Promise<Order> => {
    const items: OrderItem[] = cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId && p.in_stock);
        if (!product) return null;
        return {
          productId: product.id,
          name: product.name,
          variantLabel: item.variantLabel,
          quantity: Math.min(MAX_ITEM_QTY, Math.max(1, item.quantity)),
          unitPrice: getVariantPrice(product, item.variantLabel),
          thumbnail: product.thumbnail,
        };
      })
      .filter((x): x is OrderItem => x !== null);

    // Attempt backend order creation first
    let shouldFallback = false;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((it) => ({
            productId: it.productId,
            variantLabel: it.variantLabel,
            quantity: it.quantity,
          })),
          coupon: appliedCoupon,
          customer,
        }),
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        shouldFallback = true;
      } else {
        const data = await res.json();
        if (data?.offline === true) {
          shouldFallback = true;
        } else if (res.ok && data?.ok && data?.order) {
          const serverOrder: Order = data.order;
          setOrders((prev) => deduplicateOrders([serverOrder, ...prev]));
          clearCart();
          return serverOrder;
        } else {
          throw new Error(data?.error || data?.message || "অর্ডার সম্পন্ন করা যায়নি");
        }
      }
    } catch (err) {
      if (err instanceof TypeError) {
        shouldFallback = true;
      } else {
        throw err;
      }
    }

    if (!shouldFallback) {
      throw new Error("অর্ডার সম্পন্ন করা যায়নি");
    }

    // Graceful localStorage fallback when backend is offline
    const shipping = getShippingFee(customer.area);
    const total = Math.max(0, subtotal - discount + shipping);
    const maxNum = orders.reduce((max, o) => {
      const m = /^ORD-L?(\d+)$/.exec(o.id);
      if (!m) return max;
      const n = Number.parseInt(m[1], 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 1042);
    const num = maxNum + 1;
    const nowTime = new Date().toLocaleTimeString("bn-BD", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const dateStr = new Date().toLocaleDateString("bn-BD", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const normalizedCustomer: OrderCustomer = {
      ...customer,
      name: customer.name.trim(),
      phone: normalizeBdPhone(customer.phone),
      email: customer.email?.trim() || undefined,
      address: customer.address.trim(),
      paymentNumber:
        customer.paymentMethod !== "cod" && customer.paymentNumber
          ? customer.paymentMethod === "card"
            ? customer.paymentNumber.trim()
            : normalizeBdPhone(customer.paymentNumber)
          : undefined,
      paymentTrxId:
        customer.paymentMethod !== "cod" && customer.paymentTrxId
          ? customer.paymentTrxId.trim()
          : undefined,
      note: customer.note?.trim() || undefined,
    };
    const newOrder: Order = {
      id: `ORD-L${num}`,
      date: dateStr,
      status: "প্রক্রিয়াধীন",
      courier: "Steadfast Express",
      trackingCode: `SF-BD-L${894200 + num}`,
      estimatedDelivery:
        customer.area === "dhaka" ? "২৪–৪৮ ঘণ্টা (ঢাকার ভেতরে)" : "২–৪ কর্মদিবস (ঢাকার বাইরে)",
      timeline: [
        {
          step: "অর্ডার গৃহীত",
          time: `${dateStr}, ${nowTime}`,
          detail: "আপনার অর্ডার সফলভাবে গ্রহণ করা হয়েছে",
          done: true,
        },
        {
          step: "প্রস্তুত হচ্ছে",
          time: "চলমান",
          detail: "মান যাচাই ও নিরাপদ প্যাকেজিং প্রক্রিয়াধীন",
          done: false,
        },
        {
          step: "কুরিয়ারে হস্তান্তর",
          time: "অপেক্ষমান",
          detail: "Steadfast Express-এ হস্তান্তরের জন্য প্রস্তুত",
          done: false,
        },
        {
          step: "ডেলিভারি সম্পন্ন",
          time: "অপেক্ষমান",
          detail: "আপনার ঠিকানায় পৌঁছে দেওয়া হবে",
          done: false,
        },
      ],
      items,
      subtotal,
      discount,
      shipping,
      total,
      coupon: appliedCoupon,
      customer: normalizedCustomer,
    };

    setOrders((prev) => deduplicateOrders([newOrder, ...prev]));
    clearCart();
    return newOrder;
  };

  const reorderOrder = (orderId: string): number => {
    const found = orders.find((o) => o.id === orderId);
    if (!found) return 0;
    let added = 0;
    found.items.forEach((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product || !product.in_stock) return;
      if (!Number.isFinite(item.quantity) || item.quantity < 1) return;
      const qty = Math.min(MAX_ITEM_QTY, Math.floor(item.quantity));
      const resolvedVariant =
        product.variants.length === 0 || product.variants.some((v) => v.label === item.variantLabel)
          ? item.variantLabel
          : product.default_variant || product.variants[0]?.label;
      addToCart(item.productId, resolvedVariant, qty, false);
      added += qty;
    });
    return added;
  };

  const cancelOrder = async (orderId: string): Promise<boolean> => {
    const found = orders.find((o) => o.id === orderId);
    if (!found || found.status !== "প্রক্রিয়াধীন") return false;
    if (cancellingSetRef.current.has(orderId)) return false;

    cancellingSetRef.current.add(orderId);
    let shouldFallback = false;

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: found.customer.phone }),
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        shouldFallback = true;
      } else {
        const data = await res.json();
        if (data?.offline === true) {
          shouldFallback = true;
        } else if (res.ok && data?.ok) {
          setOrders((prev) =>
            prev.map((o) => (o.id === orderId ? { ...o, status: "বাতিল" } : o)),
          );
          return true;
        } else {
          if (res.status === 409) {
            try {
              const syncRes = await fetch(
                `/api/orders/${encodeURIComponent(orderId)}?phone=${encodeURIComponent(normalizeBdPhone(found.customer.phone))}`,
              );
              if (syncRes.ok) {
                const liveOrder = await syncRes.json();
                if (liveOrder && typeof liveOrder.id === "string") {
                  syncOrder(liveOrder as Order);
                }
              }
            } catch {
              // ignore sync failure
            }
          }
          return false;
        }
      }
    } catch (err) {
      if (err instanceof TypeError) {
        shouldFallback = true;
      } else {
        return false;
      }
    } finally {
      cancellingSetRef.current.delete(orderId);
    }

    if (!shouldFallback) return false;

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: "বাতিল" } : o)),
    );
    return true;
  };

  const syncOrder = (order: Order) => {
    setOrders((prev) => {
      const exists = prev.some((o) => o.id === order.id);
      if (exists) {
        return prev.map((o) => (o.id === order.id ? order : o));
      }
      return deduplicateOrders([order, ...prev]);
    });
  };

  const updateProfile = (next: CustomerProfile) => {
    setProfile(next);
  };

  const saveAddress = (addr: Omit<SavedAddress, "id"> & { id?: string }) => {
    const id = addr.id || `addr-${Date.now()}`;
    setAddresses((prev) => {
      const base = addr.isDefault ? prev.map((a) => ({ ...a, isDefault: false })) : prev;
      const exists = base.some((a) => a.id === id);
      if (exists) {
        return base.map((a) => (a.id === id ? { ...addr, id } : a));
      }
      return [{ ...addr, id }, ...base];
    });
  };

  const deleteAddress = (id: string) => {
    setAddresses((prev) => {
      const remaining = prev.filter((a) => a.id !== id);
      if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      return remaining;
    });
  };

  const setDefaultAddress = (id: string) => {
    setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
  };

  const loyaltyPoints = useMemo(() => {
    const totalSpent = orders
      .filter((o) => o.status !== "বাতিল")
      .reduce((sum, o) => sum + o.total, 0);
    return Math.floor(totalSpent / 100) * 5;
  }, [orders]);

  const value: StoreContextValue = {
    products,
    categories,
    siteSettings,
    refreshSiteData,
    cart,
    wishlist,
    orders,
    profile,
    addresses,
    loyaltyPoints,
    appliedCoupon,
    appliedCouponRule,
    couponLoading,
    isCartOpen,
    setIsCartOpen,
    quickViewProduct,
    setQuickViewProduct,
    invoiceOrder,
    setInvoiceOrder,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    toggleWishlist,
    isWishlisted,
    applyCoupon,
    removeCoupon,
    cartCount,
    subtotal,
    discount,
    getShippingFee,
    placeOrder,
    reorderOrder,
    cancelOrder,
    syncOrder,
    updateProfile,
    saveAddress,
    deleteAddress,
    setDefaultAddress,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used within StoreProvider");
  }
  return ctx;
}
