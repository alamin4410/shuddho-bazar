import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { PRODUCTS, type Product } from "@/data/products";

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

interface StoreContextValue {
  cart: CartItem[];
  wishlist: number[];
  orders: Order[];
  profile: CustomerProfile;
  addresses: SavedAddress[];
  loyaltyPoints: number;
  appliedCoupon: string | null;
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
  applyCoupon: (code: string) => { ok: boolean; message: string };
  removeCoupon: () => void;
  cartCount: number;
  subtotal: number;
  discount: number;
  getShippingFee: (area?: "dhaka" | "outside") => number;
  placeOrder: (customer: OrderCustomer) => Order;
  reorderOrder: (orderId: string) => number;
  cancelOrder: (orderId: string) => boolean;
  updateProfile: (next: CustomerProfile) => void;
  saveAddress: (addr: Omit<SavedAddress, "id"> & { id?: string }) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
}

const CART_KEY = "shuddho_cart";
const WISHLIST_KEY = "shuddho_wishlist";
const ORDERS_KEY = "shuddho_orders";
const COUPON_KEY = "shuddho_coupon";
const PROFILE_KEY = "shuddho_profile";
const ADDRESSES_KEY = "shuddho_addresses";

const DEFAULT_PROFILE: CustomerProfile = {
  name: "রাশেদুল করিম",
  phone: "01712-345678",
  email: "rashed@example.com",
};

const DEFAULT_ADDRESSES: SavedAddress[] = [
  {
    id: "addr-1",
    label: "বাসা",
    street: "বাড়ি ১৪, রোড ৬, ধানমন্ডি, ঢাকা-১২০৫",
    divisionBn: "ঢাকা",
    districtBn: "ঢাকা",
    upazilaBn: "ধানমন্ডি",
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
  shipping: 0,
  total: 1404,
  coupon: "SHUDDHO10",
  customer: {
    name: "রাশেদুল করিম",
    phone: "01712-345678",
    email: "rashed@example.com",
    address: "বাড়ি ১৪, রোড ৬, ধানমন্ডি, ঢাকা-১২০৫",
    area: "dhaka",
    paymentMethod: "cod",
  },
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function getVariantPrice(product: Product, variantLabel: string): number {
  const variant = product.variants.find((v) => v.label === variantLabel);
  return variant ? variant.price : product.price;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>(CART_KEY, []));
  const [wishlist, setWishlist] = useState<number[]>(() => readStorage<number[]>(WISHLIST_KEY, []));
  const [orders, setOrders] = useState<Order[]>(() => {
    const stored = readStorage<Order[]>(ORDERS_KEY, []);
    if (stored.length === 0) return [SEEDED_ORDER];
    return stored.map((o) =>
      o.id === SEEDED_ORDER.id
        ? {
            ...SEEDED_ORDER,
            ...o,
            courier: o.courier || SEEDED_ORDER.courier,
            trackingCode: o.trackingCode || SEEDED_ORDER.trackingCode,
            estimatedDelivery: o.estimatedDelivery || SEEDED_ORDER.estimatedDelivery,
            timeline: o.timeline && o.timeline.length > 0 ? o.timeline : SEEDED_ORDER.timeline,
          }
        : o,
    );
  });
  const [profile, setProfile] = useState<CustomerProfile>(() =>
    readStorage<CustomerProfile>(PROFILE_KEY, DEFAULT_PROFILE),
  );
  const [addresses, setAddresses] = useState<SavedAddress[]>(() => {
    const stored = readStorage<SavedAddress[]>(ADDRESSES_KEY, []);
    return stored.length > 0 ? stored : DEFAULT_ADDRESSES;
  });
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(() =>
    readStorage<string | null>(COUPON_KEY, null),
  );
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
    } catch {
      // ignore storage errors
    }
  }, [appliedCoupon]);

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
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) return;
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
          quantity: next[idx].quantity + Math.max(1, quantity),
        };
        return next;
      }
      return [...prev, { productId, variantLabel: resolvedVariant, quantity: Math.max(1, quantity) }];
    });

    if (openDrawer) {
      setIsCartOpen(true);
    }
  };

  const updateQuantity = (productId: number, variantLabel: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, variantLabel);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantLabel === variantLabel
          ? { ...item, quantity }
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
    setCart([]);
    setAppliedCoupon(null);
  };

  const toggleWishlist = (productId: number) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  };

  const isWishlisted = (productId: number) => wishlist.includes(productId);

  const applyCoupon = (code: string): { ok: boolean; message: string } => {
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      return { ok: false, message: "অনুগ্রহ করে কুপন কোড লিখুন।" };
    }
    if (normalized === "SHUDDHO10") {
      setAppliedCoupon("SHUDDHO10");
      return { ok: true, message: "SHUDDHO10 প্রয়োগ হয়েছে — ১০% ছাড়।" };
    }
    if (normalized === "FREEDEL") {
      setAppliedCoupon("FREEDEL");
      return { ok: true, message: "FREEDEL প্রয়োগ হয়েছে — ডেলিভারি চার্জ ফ্রি।" };
    }
    return { ok: false, message: "সঠিক কুপন কোড নয়। ব্যবহার করুন: SHUDDHO10 অথবা FREEDEL" };
  };

  const removeCoupon = () => setAppliedCoupon(null);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const product = PRODUCTS.find((p) => p.id === item.productId);
      if (!product) return sum;
      return sum + getVariantPrice(product, item.variantLabel) * item.quantity;
    }, 0);
  }, [cart]);

  const discount = useMemo(() => {
    if (appliedCoupon === "SHUDDHO10") {
      return Math.round(subtotal * 0.1);
    }
    return 0;
  }, [appliedCoupon, subtotal]);

  const getShippingFee = (area: "dhaka" | "outside" = "dhaka") => {
    if (cart.length === 0) return 0;
    if (appliedCoupon === "FREEDEL" || subtotal >= 1500) return 0;
    return area === "dhaka" ? 60 : 120;
  };

  const placeOrder = (customer: OrderCustomer): Order => {
    const items: OrderItem[] = cart
      .map((item) => {
        const product = PRODUCTS.find((p) => p.id === item.productId);
        if (!product) return null;
        return {
          productId: product.id,
          name: product.name,
          variantLabel: item.variantLabel,
          quantity: item.quantity,
          unitPrice: getVariantPrice(product, item.variantLabel),
          thumbnail: product.thumbnail,
        };
      })
      .filter((x): x is OrderItem => x !== null);

    const shipping = getShippingFee(customer.area);
    const total = Math.max(0, subtotal - discount + shipping);
    const num = 1043 + orders.length;
    const nowTime = new Date().toLocaleTimeString("bn-BD", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const dateStr = new Date().toLocaleDateString("bn-BD", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const newOrder: Order = {
      id: `ORD-${num}`,
      date: dateStr,
      status: "প্রক্রিয়াধীন",
      courier: "Steadfast Express",
      trackingCode: `SF-BD-${894200 + num}`,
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
      customer,
    };

    setOrders((prev) => [newOrder, ...prev]);
    clearCart();
    return newOrder;
  };

  const reorderOrder = (orderId: string): number => {
    const found = orders.find((o) => o.id === orderId);
    if (!found) return 0;
    let added = 0;
    found.items.forEach((item) => {
      addToCart(item.productId, item.variantLabel, item.quantity, false);
      added += item.quantity;
    });
    return added;
  };

  const cancelOrder = (orderId: string): boolean => {
    const found = orders.find((o) => o.id === orderId);
    if (!found || found.status !== "প্রক্রিয়াধীন") return false;
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: "বাতিল" } : o)),
    );
    return true;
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
    cart,
    wishlist,
    orders,
    profile,
    addresses,
    loyaltyPoints,
    appliedCoupon,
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
