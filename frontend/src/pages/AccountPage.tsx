import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  FileText,
  Home,
  MapPin,
  MessageCircle,
  Package,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  User,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { type Order, type OrderStatus, useStore } from "@/context/StoreContext";
import { formatBDT, isValidBdPhone, isValidEmail, normalizeBdPhone, toBengaliNumber, toWhatsAppBdPhone } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";

interface GeoDataset {
  divisions: Array<{ id: string; name: string; bn: string }>;
  districts: Array<{ id: string; division_id: string; name: string; bn: string }>;
  upazilas: Array<{ id: string; district_id: string; name: string; bn: string }>;
  unions: Array<{ id: string; upazila_id: string; name: string; bn: string }>;
}

const STATUS_FILTERS: Array<"সব" | OrderStatus> = [
  "সব",
  "প্রক্রিয়াধীন",
  "পাঠানো হয়েছে",
  "ডেলিভারি সম্পন্ন",
  "বাতিল",
];

function getStepIndex(status: OrderStatus): number {
  if (status === "ডেলিভারি সম্পন্ন") return 3;
  if (status === "পাঠানো হয়েছে") return 2;
  if (status === "প্রক্রিয়াধীন") return 1;
  return 0;
}

export function AccountPage() {
  const {
    orders,
    profile,
    addresses,
    siteSettings,
    loyaltyPoints,
    setInvoiceOrder,
    reorderOrder,
    cancelOrder,
    syncOrder,
    updateProfile,
    saveAddress,
    deleteAddress,
    setDefaultAddress,
  } = useStore();

  const supportWaNumber = toWhatsAppBdPhone(siteSettings.brand.phone) || "8801712345678";

  const [activeTab, setActiveTab] = useState("orders");
  const [statusFilter, setStatusFilter] = useState<"সব" | OrderStatus>("সব");
  const [orderSearch, setOrderSearch] = useState("");
  const [trackId, setTrackId] = useState(orders[0]?.id || "");
  const [trackPhone, setTrackPhone] = useState("");
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Profile edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [phoneInput, setPhoneInput] = useState(profile.phone);
  const [emailInput, setEmailInput] = useState(profile.email);

  // New address form state
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState<"বাসা" | "অফিস" | "অন্যান্য">("বাসা");
  const [addrStreet, setAddrStreet] = useState("");
  const [addrArea, setAddrArea] = useState<"dhaka" | "outside">("dhaka");
  const [geo, setGeo] = useState<GeoDataset | null>(null);
  const [addrDivisionId, setAddrDivisionId] = useState("6");
  const [addrDistrictId, setAddrDistrictId] = useState("47");
  const [addrUpazilaId, setAddrUpazilaId] = useState("");
  const [addrUnionId, setAddrUnionId] = useState("");

  useEffect(() => {
    if (!showNewAddress || geo) return;
    let cancelled = false;
    fetch("/data/bd-locations.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GeoDataset | null) => {
        if (!cancelled && data && Array.isArray(data.divisions)) {
          setGeo(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showNewAddress, geo]);

  const addrDistricts = useMemo(
    () => (geo && addrDivisionId ? geo.districts.filter((d) => d.division_id === addrDivisionId) : []),
    [geo, addrDivisionId],
  );
  const addrUpazilas = useMemo(
    () => (geo && addrDistrictId ? geo.upazilas.filter((u) => u.district_id === addrDistrictId) : []),
    [geo, addrDistrictId],
  );
  const addrUnions = useMemo(
    () => (geo && addrUpazilaId ? geo.unions.filter((un) => un.upazila_id === addrUpazilaId) : []),
    [geo, addrUpazilaId],
  );

  const totalSpent = useMemo(
    () =>
      orders
        .filter((o) => o.status !== "বাতিল")
        .reduce((sum, o) => sum + o.total, 0),
    [orders],
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = statusFilter === "সব" || o.status === statusFilter;
      const matchQuery =
        !q ||
        o.id.toLowerCase().includes(q) ||
        o.items.some((item) => item.name.toLowerCase().includes(q));
      return matchStatus && matchQuery;
    });
  }, [orders, statusFilter, orderSearch]);

  const trackedOrder = orders.find(
    (o) => o.id.toLowerCase() === trackId.trim().toLowerCase(),
  );

  useEffect(() => {
    const controller = new AbortController();
    const activeOrders = orders.filter(
      (o) => /^ORD-\d{4,}$/i.test(o.id) && o.status !== "ডেলিভারি সম্পন্ন" && o.status !== "বাতিল",
    );
    if (activeOrders.length === 0) return;

    const syncAllActive = async () => {
      await Promise.all(
        activeOrders.slice(0, 10).map(async (ord) => {
          const phoneForLookup = normalizeBdPhone(ord.customer?.phone || profile.phone);
          if (!phoneForLookup) return;
          try {
            const res = await fetch(
              `/api/orders/${encodeURIComponent(ord.id)}?phone=${encodeURIComponent(phoneForLookup)}`,
              { signal: controller.signal },
            );
            const ct = res.headers.get("content-type") || "";
            if (!ct.includes("application/json")) return;
            const data = await res.json();
            if (res.ok && !data?.offline && data && typeof data.id === "string") {
              syncOrder(data as Order);
            }
          } catch {
            // ignore offline/abort
          }
        }),
      );
    };
    void syncAllActive();
    return () => controller.abort();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "track") return;
    const trimmed = trackId.trim().toUpperCase();
    if (!/^ORD-\d{4,}$/.test(trimmed)) return;

    const localMatch = orders.find((o) => o.id.toUpperCase() === trimmed);
    const rawLookupPhone = trackPhone.trim() || localMatch?.customer.phone || profile.phone;
    const phoneForLookup = normalizeBdPhone(rawLookupPhone);
    if (!phoneForLookup) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(trimmed)}?phone=${encodeURIComponent(phoneForLookup)}`,
          { signal: controller.signal },
        );
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) return;
        const data = await res.json();
        if (data?.offline === true) return;
        if (res.ok && data && typeof data.id === "string") {
          syncOrder(data as Order);
        }
      } catch {
        // Ignore offline/abort errors when syncing tracked order
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeTab, trackId, trackPhone, profile.phone]);

  const handleReorder = (order: Order) => {
    const count = reorderOrder(order.id);
    if (count > 0) {
      toast.success(`${order.id}-এর ${toBengaliNumber(count)}টি পণ্য কার্টে যোগ হয়েছে`);
    } else {
      toast.error("দুঃখিত, এই অর্ডারের পণ্যগুলো বর্তমানে স্টকে নেই");
    }
  };

  const handleCancelOrder = async (order: Order) => {
    if (cancellingId === order.id) return;
    setCancellingId(order.id);
    try {
      const ok = await cancelOrder(order.id);
      if (ok) {
        toast.info(`অর্ডার ${order.id} বাতিল করা হয়েছে`);
      } else {
        toast.error("অর্ডার বাতিল করা সম্ভব হয়নি");
      }
    } finally {
      setCancellingId((prev) => (prev === order.id ? null : prev));
    }
  };

  const handleTrackFromHistory = (orderId: string) => {
    setTrackId(orderId);
    setActiveTab("track");
  };

  const handleCopyTracking = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedTracking(true);
      toast.success(`ট্র্যাকিং কোড ${code} কপি হয়েছে`);
      setTimeout(() => setCopiedTracking(false), 1800);
    } catch {
      toast.error("কপি করা সম্ভব হয়নি");
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    const trimmedEmail = emailInput.trim();
    if (!trimmedName || trimmedName.length > 120 || !isValidBdPhone(phoneInput)) {
      toast.error("অনুগ্রহ করে নাম এবং সঠিক মোবাইল নম্বর লিখুন");
      return;
    }
    if (trimmedEmail && (trimmedEmail.length > 160 || !isValidEmail(trimmedEmail))) {
      toast.error("অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন");
      return;
    }
    updateProfile({
      name: trimmedName,
      phone: phoneInput.trim(),
      email: trimmedEmail,
    });
    setEditingProfile(false);
    toast.success("গ্রাহক প্রোফাইল সফলভাবে আপডেট হয়েছে");
  };

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const streetTrimmed = addrStreet.trim();
    if (!streetTrimmed) {
      toast.error("অনুগ্রহ করে বিস্তারিত ঠিকানা লিখুন");
      return;
    }

    let resolvedDivisionId = addrDivisionId;
    let resolvedDistrictId = addrDistrictId;
    let resolvedUpazilaId = addrUpazilaId;
    let resolvedUnionId = addrUnionId;

    if (geo && (!resolvedDistrictId || !resolvedDivisionId)) {
      const lowerStreet = streetTrimmed.toLowerCase();
      const matchedDistrict = geo.districts.find(
        (d) =>
          streetTrimmed.includes(d.bn) ||
          lowerStreet.includes(d.name.toLowerCase()),
      );
      if (matchedDistrict) {
        resolvedDistrictId = matchedDistrict.id;
        resolvedDivisionId = matchedDistrict.division_id;
      } else if (addrArea === "dhaka") {
        resolvedDivisionId = "6";
        resolvedDistrictId = "47";
      }
    }

    if (geo && resolvedDistrictId && !resolvedUpazilaId) {
      const lowerStreet = streetTrimmed.toLowerCase();
      const matchedUpazila = geo.upazilas.find(
        (u) =>
          u.district_id === resolvedDistrictId &&
          (streetTrimmed.includes(u.bn) || lowerStreet.includes(u.name.toLowerCase())),
      );
      if (matchedUpazila) {
        resolvedUpazilaId = matchedUpazila.id;
      }
    }

    const selDiv = geo?.divisions.find((d) => d.id === resolvedDivisionId);
    const selDist = geo?.districts.find((d) => d.id === resolvedDistrictId);
    const selUpz = geo?.upazilas.find((u) => u.id === resolvedUpazilaId);
    const selUnion = geo?.unions.find((un) => un.id === resolvedUnionId);

    const syncedArea: "dhaka" | "outside" = selDist
      ? selDist.name.toLowerCase() === "dhaka"
        ? "dhaka"
        : "outside"
      : addrArea;

    saveAddress({
      label: addrLabel,
      street: streetTrimmed,
      divisionId: resolvedDivisionId || undefined,
      districtId: resolvedDistrictId || undefined,
      upazilaId: resolvedUpazilaId || undefined,
      unionId: resolvedUnionId || undefined,
      divisionBn: selDiv?.bn,
      districtBn: selDist?.bn,
      upazilaBn: selUpz?.bn,
      unionBn: selUnion?.bn,
      area: syncedArea,
      isDefault: addresses.length === 0,
    });
    setAddrStreet("");
    setAddrDivisionId("6");
    setAddrDistrictId("47");
    setAddrUpazilaId("");
    setAddrUnionId("");
    setAddrArea("dhaka");
    setShowNewAddress(false);
    toast.success("নতুন ঠিকানা সংরক্ষণ করা হয়েছে");
  };

  const activeStepIdx = trackedOrder ? getStepIndex(trackedOrder.status) : 0;
  const trackingSteps =
    trackedOrder?.timeline && trackedOrder.timeline.length > 0
      ? trackedOrder.timeline
      : [
          {
            step: "অর্ডার গৃহীত",
            time: trackedOrder?.date || "",
            detail: "অর্ডার নিশ্চিত হয়েছে",
            done: true,
          },
          {
            step: "প্রস্তুত হচ্ছে",
            time: activeStepIdx >= 2 ? "সম্পন্ন" : "চলমান",
            detail: "প্যাকেজিং প্রক্রিয়াধীন",
            done: activeStepIdx >= 2,
          },
          {
            step: "কুরিয়ারে হস্তান্তর",
            time:
              activeStepIdx >= 3
                ? "সম্পন্ন"
                : activeStepIdx === 2
                  ? "পথে আছে"
                  : "অপেক্ষমান",
            detail: trackedOrder?.courier || "Steadfast Express",
            done: activeStepIdx >= 2,
          },
          {
            step: "ডেলিভারি সম্পন্ন",
            time: activeStepIdx >= 3 ? "সম্পন্ন" : "অপেক্ষমান",
            detail: "ঠিকানায় পৌঁছানো",
            done: activeStepIdx >= 3,
          },
        ];

  const tierLabel = loyaltyPoints >= 200 ? "গোল্ড মেম্বার" : "প্রিমিয়াম ক্রেতা";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#19674D]/30 pb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">আমার অ্যাকাউন্ট</h1>
          <p className="mt-1 text-sm text-[#2A4D40]">
            আপনার অর্ডার ইতিহাস, লাইভ ট্র্যাকিং, চালানপত্র ও সেভ করা ঠিকানা পরিচালনা করুন
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[#19674D]/60 bg-mint-fine-grid px-3.5 py-1.5 text-xs font-bold text-ink shadow-sm">
          <Sparkles className="h-3.5 w-3.5 text-[#19674D]" />
          <span>{tierLabel}</span>
          <span className="rounded-full bg-[#0D3326] px-2 py-0.5 text-[11px] text-white">
            {toBengaliNumber(loyaltyPoints)} পয়েন্ট
          </span>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-8">
        <TabsList>
          <TabsTrigger value="orders" className="min-h-[44px]">
            <Package className="mr-1.5 h-4 w-4" />
            অর্ডার ইতিহাস ({toBengaliNumber(orders.length)})
          </TabsTrigger>
          <TabsTrigger value="track" className="min-h-[44px]">
            <Search className="mr-1.5 h-4 w-4" />
            অর্ডার ট্র্যাকিং
          </TabsTrigger>
          <TabsTrigger value="profile" className="min-h-[44px]">
            <User className="mr-1.5 h-4 w-4" />
            প্রোফাইল ও ঠিকানা
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: ORDER HISTORY */}
        <TabsContent value="orders" className="space-y-6">
          <h2 className="sr-only">অর্ডার ইতিহাস</h2>
          {/* 3 KPI Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <motion.div
              initial={{ y: 6 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.2 }}
              className="rounded-xl border border-[#19674D]/75 bg-mint-fine-grid p-4 shadow-sm"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#2A4D40]">
                <span>মোট অর্ডার</span>
                <ShoppingBag className="h-4 w-4 text-[#19674D]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-ink">
                {toBengaliNumber(orders.length)}টি
              </p>
            </motion.div>

            <motion.div
              initial={{ y: 6 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.2 }}
              className="rounded-xl border border-[#19674D]/75 bg-mint-fine-grid p-4 shadow-sm"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#2A4D40]">
                <span>মোট ক্রয়</span>
                <Package className="h-4 w-4 text-[#19674D]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-forest">
                {formatBDT(totalSpent)}
              </p>
            </motion.div>

            <motion.div
              initial={{ y: 6 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.2 }}
              className="rounded-xl border border-[#19674D]/75 bg-mint-fine-grid p-4 shadow-sm"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#2A4D40]">
                <span>রিওয়ার্ড পয়েন্ট</span>
                <Award className="h-4 w-4 text-[#19674D]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-ink">
                {toBengaliNumber(loyaltyPoints)} পয়েন্ট
              </p>
            </motion.div>
          </div>

          {/* Search & Status Filters */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#19674D]/60 bg-mint-fine-grid-soft p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`min-h-[44px] min-w-[44px] rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                      active
                        ? "border-[#0D3326] bg-[#0D3326] text-white"
                        : "border-[#19674D]/50 bg-mint-fine-grid text-ink hover:bg-[#C1E1D6]"
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#2A4D40]" />
              <Input
                aria-label="অর্ডার বা পণ্য খুঁজুন"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="অর্ডার বা পণ্য খুঁজুন..."
                className="h-11 pl-8 text-xs"
              />
            </div>
          </div>

          {/* Order Cards */}
          {filteredOrders.length === 0 ? (
            <div className="rounded-xl border border-[#19674D]/60 bg-mint-fine-grid p-8 text-center text-sm text-ink-muted">
              এই ফিল্টারে কোনো অর্ডার পাওয়া যায়নি।
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order, index) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.04 }}
                  className="rounded-xl border border-[#19674D]/75 bg-mint-fine-grid p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#19674D]/25 pb-3">
                    <div>
                      <p className="font-display text-base font-bold text-ink">{order.id}</p>
                      <p className="text-xs text-[#2A4D40]">তারিখ: {order.date}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={order.status === "বাতিল" ? "ochre" : "forest"}
                      >
                        {order.status}
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleTrackFromHistory(order.id)}
                        className="min-h-[44px]"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        <span>ট্র্যাক</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setInvoiceOrder(order)}
                        className="min-h-[44px]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>চালানপত্র</span>
                      </Button>
                      {order.status !== "বাতিল" && (
                        <Button
                          size="sm"
                          onClick={() => handleReorder(order)}
                          className="min-h-[44px]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>পুনরায় অর্ডার</span>
                        </Button>
                      )}
                      {order.status === "প্রক্রিয়াধীন" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={cancellingId === order.id}
                          onClick={() => handleCancelOrder(order)}
                          className="min-h-[44px] border-red-700/40 text-red-800 hover:bg-red-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>{cancellingId === order.id ? "বাতিল হচ্ছে..." : "বাতিল"}</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 space-y-2.5 text-sm">
                    {order.items.map((item, idx) => (
                      <div
                        key={`${item.productId}-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-[#19674D]/25 bg-mint-fine-grid-soft px-3 py-2"
                      >
                        <div className="flex items-center gap-3">
                          {item.thumbnail && item.thumbnail.trim() !== "" && (
                            <img
                              src={item.thumbnail}
                              alt={item.name}
                              className="h-11 w-11 rounded-lg border border-[#19674D]/40 object-cover bg-white"
                            />
                          )}
                          <div>
                            <p className="font-semibold text-ink">{item.name}</p>
                            <p className="text-xs text-[#2A4D40]">
                              {item.variantLabel} × {toBengaliNumber(item.quantity)}
                            </p>
                          </div>
                        </div>
                        <span className="font-bold text-ink">
                          {formatBDT(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#19674D]/25 pt-3 text-sm font-bold text-ink">
                    <span>সর্বমোট</span>
                    <span className="text-base text-forest">{formatBDT(order.total)}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: ORDER TRACKING */}
        <TabsContent value="track">
          <h2 className="sr-only">অর্ডার ট্র্যাকিং</h2>
          <div className="rounded-xl border border-[#19674D]/75 bg-mint-fine-grid p-6 space-y-6 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
                <div className="space-y-2 flex-1 max-w-xs">
                  <label htmlFor="account-track-id" className="block font-display text-lg font-bold text-ink">
                    অর্ডার নম্বর দিয়ে লাইভ ট্র্যাকিং
                  </label>
                  <Input
                    id="account-track-id"
                    value={trackId}
                    onChange={(e) => setTrackId(e.target.value)}
                    placeholder="যেমন: ORD-1042"
                    className="min-h-[44px] border-[#19674D]/35 bg-white/70 focus-visible:ring-[#19674D]"
                  />
                </div>
                <div className="space-y-2 w-full sm:w-48">
                  <label htmlFor="account-track-phone" className="block text-xs font-bold text-[#2A4D40]">
                    মোবাইল যাচাই (অন্য অর্ডার হলে)
                  </label>
                  <Input
                    id="account-track-phone"
                    type="tel"
                    value={trackPhone}
                    onChange={(e) => setTrackPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="min-h-[44px] border-[#19674D]/35 bg-white/70 focus-visible:ring-[#19674D]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {orders.slice(0, 5).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setTrackId(o.id)}
                    className={`min-h-[44px] min-w-[44px] rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                      trackId.trim().toLowerCase() === o.id.toLowerCase()
                        ? "border-[#0D3326] bg-[#0D3326] text-white"
                        : "border-[#19674D]/50 bg-mint-fine-grid-soft text-ink hover:bg-[#C1E1D6]"
                    }`}
                  >
                    {o.id}
                  </button>
                ))}
              </div>
            </div>

            {trackedOrder ? (
              <div className="space-y-6">
                {trackedOrder.status === "বাতিল" ? (
                  <div className="rounded-xl border border-red-700/40 bg-red-50/70 p-4 text-sm font-semibold text-red-900">
                    এই অর্ডারটি ({trackedOrder.id}) বাতিল করা হয়েছে।
                  </div>
                ) : (
                  <>
                    {/* 4-Step Animated Progress Stepper */}
                    <div className="rounded-xl border border-[#19674D]/50 bg-mint-fine-grid-soft p-5">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                        {trackingSteps.map((st, idx) => {
                          const isCompleted = st.done;
                          const isCurrent =
                            !isCompleted &&
                            (idx === 0 || trackingSteps[idx - 1]?.done);
                          return (
                            <motion.div
                              key={st.step}
                              initial={{ y: 4 }}
                              animate={{ y: 0 }}
                              transition={{ duration: 0.18 }}
                              className="relative flex flex-col gap-1.5 rounded-lg border border-[#19674D]/35 bg-white/80 p-3"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                                    isCompleted
                                      ? "bg-[#0D3326] text-white"
                                      : isCurrent
                                        ? "bg-[#C1E1D6] text-[#0D3326] ring-2 ring-[#19674D] motion-safe:animate-pulse"
                                        : "bg-stone-200 text-ink-muted"
                                  }`}
                                >
                                  {isCompleted ? (
                                    <CheckCircle2 className="h-4 w-4" />
                                  ) : (
                                    <Clock className="h-3.5 w-3.5" />
                                  )}
                                </span>
                                <span className="text-xs font-bold text-ink">{st.step}</span>
                              </div>
                              <p className="text-[11px] font-semibold text-[#19674D]">{st.time}</p>
                              <p className="text-[11px] text-ink-muted">{st.detail}</p>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Courier & Order Info Card */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-[#19674D]/55 bg-mint-fine-grid-soft p-4 space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-ink">{trackedOrder.id}</span>
                          <Badge variant="forest">{trackedOrder.status}</Badge>
                        </div>
                        <p className="text-ink-muted">গ্রাহক: {trackedOrder.customer.name}</p>
                        <p className="text-ink-muted">ঠিকানা: {trackedOrder.customer.address}</p>
                        <p className="font-bold text-forest">
                          মোট মূল্য: {formatBDT(trackedOrder.total)}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#19674D]/55 bg-mint-fine-grid-soft p-4 space-y-2.5 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 font-bold text-ink">
                            <Truck className="h-4 w-4 text-[#19674D]" />
                            {trackedOrder.courier || "Steadfast Express"}
                          </span>
                          <span className="text-xs font-semibold text-[#2A4D40]">
                            {trackedOrder.estimatedDelivery || "২৪–৪৮ ঘণ্টা"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-[#19674D]/35 bg-white/75 px-3 py-2">
                          <span className="text-xs font-bold text-ink">
                            কনসাইনমেন্ট: {trackedOrder.trackingCode || `SF-${trackedOrder.id}`}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyTracking(
                                trackedOrder.trackingCode || `SF-${trackedOrder.id}`,
                              )
                            }
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 px-2 text-xs font-bold text-forest hover:underline"
                          >
                            {copiedTracking ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedTracking ? "কপি হয়েছে" : "কপি"}</span>
                          </button>
                        </div>
                        <a
                          href={`https://wa.me/${supportWaNumber}?text=${encodeURIComponent(
                            `হ্যালো ${siteSettings.brand.name}, আমার অর্ডার ${trackedOrder.id} সম্পর্কে জানতে চাই।`,
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-[#19674D] hover:underline"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>ডেলিভারি সাপোর্টে WhatsApp করুন</span>
                        </a>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                এই নম্বরের কোনো অর্ডার পাওয়া যায়নি।
              </p>
            )}
          </div>
        </TabsContent>

        {/* TAB 3: PROFILE & SAVED ADDRESSES */}
        <TabsContent value="profile" className="space-y-6">
          <div className="rounded-xl border border-[#19674D]/75 bg-mint-fine-grid p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#19674D]/25 pb-5">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#19674D] bg-[#0D3326] font-display text-xl font-bold text-white shadow-sm">
                  {profile.name.trim().charAt(0) || "শ"}
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-ink">{profile.name || "অতিথি গ্রাহক"}</h2>
                  <p className="text-xs font-semibold text-[#2A4D40]">
                    {profile.phone || "মোবাইল যোগ করা হয়নি"} {profile.email ? `• ${profile.email}` : ""}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="min-h-[44px]"
                onClick={() => {
                  setNameInput(profile.name);
                  setPhoneInput(profile.phone);
                  setEmailInput(profile.email);
                  setEditingProfile((v) => !v);
                }}
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{editingProfile ? "বাতিল করুন" : "প্রোফাইল এডিট করুন"}</span>
              </Button>
            </div>

            {editingProfile ? (
              <form onSubmit={handleSaveProfile} noValidate className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label htmlFor="account-profile-name" className="text-xs font-bold text-ink">
                    পূর্ণ নাম *
                  </label>
                  <Input
                    id="account-profile-name"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="min-h-[44px]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="account-profile-phone" className="text-xs font-bold text-ink">
                    মোবাইল নম্বর *
                  </label>
                  <Input
                    id="account-profile-phone"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="min-h-[44px]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="account-profile-email" className="text-xs font-bold text-ink">
                    ইমেইল
                  </label>
                  <Input
                    id="account-profile-email"
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="min-h-[44px]"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <Button type="submit" className="min-h-[44px]">প্রোফাইল সেভ করুন</Button>
                </div>
              </form>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-lg border border-[#19674D]/35 bg-mint-fine-grid-soft p-3">
                  <p className="text-xs text-[#2A4D40]">গ্রাহকের নাম</p>
                  <p className="mt-0.5 font-bold text-ink">{profile.name || "দেওয়া হয়নি"}</p>
                </div>
                <div className="rounded-lg border border-[#19674D]/35 bg-mint-fine-grid-soft p-3">
                  <p className="text-xs text-[#2A4D40]">মোবাইল নম্বর</p>
                  <p className="mt-0.5 font-bold text-ink">{profile.phone || "দেওয়া হয়নি"}</p>
                </div>
                <div className="rounded-lg border border-[#19674D]/35 bg-mint-fine-grid-soft p-3">
                  <p className="text-xs text-[#2A4D40]">ইমেইল</p>
                  <p className="mt-0.5 font-bold text-ink">{profile.email || "দেওয়া হয়নি"}</p>
                </div>
              </div>
            )}
          </div>

          {/* Saved Address Book */}
          <div className="rounded-xl border border-[#19674D]/75 bg-mint-fine-grid p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-ink flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#19674D]" />
                  <span>সেভ করা ঠিকানার তালিকা</span>
                </h3>
                <p className="text-xs text-[#2A4D40]">
                  ডিফল্ট ঠিকানাটি চেকআউট পেজে স্বয়ংক্রিয়ভাবে পূরণ হয়ে যাবে
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="min-h-[44px]"
                onClick={() => setShowNewAddress((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showNewAddress ? "বন্ধ করুন" : "নতুন ঠিকানা যোগ করুন"}</span>
              </Button>
            </div>

            {showNewAddress && (
              <form
                onSubmit={handleAddAddress}
                className="rounded-xl border border-[#19674D]/50 bg-mint-fine-grid-soft p-4 space-y-3"
              >
                <div className="flex flex-wrap gap-2">
                  {(["বাসা", "অফিস", "অন্যান্য"] as const).map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setAddrLabel(lbl)}
                      className={`min-h-[44px] min-w-[44px] rounded-full border px-3 py-1 text-xs font-bold ${
                        addrLabel === lbl
                          ? "border-[#0D3326] bg-[#0D3326] text-white"
                          : "border-[#19674D]/50 bg-white text-ink"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                  <select
                    aria-label="ডেলিভারি এলাকা"
                    value={addrArea}
                    onChange={(e) => {
                      const nextArea = e.target.value as "dhaka" | "outside";
                      setAddrArea(nextArea);
                      if (nextArea === "dhaka") {
                        setAddrDivisionId("6");
                        setAddrDistrictId("47");
                        setAddrUpazilaId("");
                        setAddrUnionId("");
                      } else if (addrDistrictId === "47") {
                        setAddrDivisionId("");
                        setAddrDistrictId("");
                        setAddrUpazilaId("");
                        setAddrUnionId("");
                      }
                    }}
                    className="min-h-[44px] rounded-full border border-[#19674D]/50 bg-white px-3 py-1 text-xs font-bold text-ink"
                  >
                    <option value="dhaka">ঢাকার ভেতরে</option>
                    <option value="outside">ঢাকার বাইরে</option>
                  </select>
                </div>
                {geo && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      aria-label="বিভাগ"
                      value={addrDivisionId}
                      onChange={(e) => {
                        setAddrDivisionId(e.target.value);
                        setAddrDistrictId("");
                        setAddrUpazilaId("");
                        setAddrUnionId("");
                      }}
                      className="min-h-[44px] w-full rounded-lg border border-[#19674D]/50 bg-white px-3 text-xs font-semibold text-ink"
                    >
                      <option value="">বিভাগ নির্বাচন করুন (ঐচ্ছিক)</option>
                      {geo.divisions.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.bn} বিভাগ
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="জেলা"
                      value={addrDistrictId}
                      disabled={!addrDivisionId}
                      onChange={(e) => {
                        const distId = e.target.value;
                        setAddrDistrictId(distId);
                        setAddrUpazilaId("");
                        setAddrUnionId("");
                        const dist = geo.districts.find((d) => d.id === distId);
                        if (dist) {
                          setAddrArea(dist.name.toLowerCase() === "dhaka" ? "dhaka" : "outside");
                        }
                      }}
                      className="min-h-[44px] w-full rounded-lg border border-[#19674D]/50 bg-white px-3 text-xs font-semibold text-ink disabled:opacity-60"
                    >
                      <option value="">জেলা নির্বাচন করুন</option>
                      {addrDistricts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.bn}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="থানা বা উপজেলা"
                      value={addrUpazilaId}
                      disabled={!addrDistrictId}
                      onChange={(e) => {
                        setAddrUpazilaId(e.target.value);
                        setAddrUnionId("");
                      }}
                      className="min-h-[44px] w-full rounded-lg border border-[#19674D]/50 bg-white px-3 text-xs font-semibold text-ink disabled:opacity-60"
                    >
                      <option value="">থানা / উপজেলা (ঐচ্ছিক)</option>
                      {addrUpazilas.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.bn}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="ইউনিয়ন"
                      value={addrUnionId}
                      disabled={!addrUpazilaId || addrUnions.length === 0}
                      onChange={(e) => setAddrUnionId(e.target.value)}
                      className="min-h-[44px] w-full rounded-lg border border-[#19674D]/50 bg-white px-3 text-xs font-semibold text-ink disabled:opacity-60"
                    >
                      <option value="">ইউনিয়ন / এলাকা (ঐচ্ছিক)</option>
                      {addrUnions.map((un) => (
                        <option key={un.id} value={un.id}>
                          {un.bn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <label htmlFor="account-new-address-street" className="sr-only">
                  বিস্তারিত ঠিকানা
                </label>
                <Input
                  id="account-new-address-street"
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  placeholder="বাড়ি, রোড, এলাকা ও জেলা লিখুন..."
                  className="min-h-[44px]"
                  required
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" className="min-h-[44px]">
                    ঠিকানা সংরক্ষণ করুন
                  </Button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`rounded-xl border p-4 space-y-2 transition-colors ${
                    addr.isDefault
                      ? "border-[#0D3326] bg-[#C1E1D6]/45"
                      : "border-[#19674D]/45 bg-mint-fine-grid-soft"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                      <Home className="h-3.5 w-3.5 text-[#19674D]" />
                      {addr.label}
                    </span>
                    {addr.isDefault ? (
                      <Badge variant="forest">ডিফল্ট ঠিকানা</Badge>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDefaultAddress(addr.id);
                          toast.success("ডিফল্ট ঠিকানা পরিবর্তন করা হয়েছে");
                        }}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-xs font-bold text-forest hover:underline"
                      >
                        ডিফল্ট করুন
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-ink">{addr.street}</p>
                  <div className="flex items-center justify-between pt-1 text-xs text-[#2A4D40]">
                    <span>{addr.area === "dhaka" ? "ঢাকার ভেতরে" : "ঢাকার বাইরে"}</span>
                    {addresses.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          deleteAddress(addr.id);
                          toast.info("ঠিকানা মুছে ফেলা হয়েছে");
                        }}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 px-2 text-red-700 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>মুছুন</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
