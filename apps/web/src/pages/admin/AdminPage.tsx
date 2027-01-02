import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  BarChart3,
  Check,
  DatabaseBackup,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShoppingBag,
  Sliders,
  Sprout,
  Store,
  Tag,
  Trash2,
  Truck,
  Upload,
  User,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { type Product } from "@/data/products";
import { InvoiceDialog } from "@/components/InvoiceDialog";
import { formatBDT, toBengaliNumber } from "@/lib/utils";
import { adminApi, getAdminToken, setAdminToken, type AdminUser } from "./adminApi";
import { AdminBackupTab, AdminCmsTab, AdminInboxReviewsTab, AdminMediaTab } from "./AdminCmsMediaTabs";
import { AdminStaffTab, ROLE_META } from "./AdminStaffTab";

type AdminTab =
  | "dashboard"
  | "products"
  | "categories"
  | "orders"
  | "coupons"
  | "cms"
  | "media"
  | "inbox"
  | "backup"
  | "staff";

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ElementType; requiredPerm: string }> = [
  { id: "dashboard", label: "Dashboard (ড্যাশবোর্ড)", icon: LayoutDashboard, requiredPerm: "analytics:read" },
  { id: "products", label: "Products (পণ্য ও দাম)", icon: Package, requiredPerm: "products:write" },
  { id: "categories", label: "Categories (ক্যাটাগরি)", icon: FolderKanban, requiredPerm: "categories:write" },
  { id: "orders", label: "Orders (অর্ডার ও কুরিয়ার)", icon: ShoppingBag, requiredPerm: "orders:read" },
  { id: "coupons", label: "Coupons (কুপন ও অফার)", icon: Tag, requiredPerm: "coupons:read" },
  { id: "cms", label: "CMS / সাইট এডিটর", icon: Sliders, requiredPerm: "settings:write" },
  { id: "media", label: "Media (ছবি আপলোড)", icon: ImageIcon, requiredPerm: "media:read" },
  { id: "inbox", label: "Inbox & Reviews", icon: MessageSquare, requiredPerm: "inbox:read" },
  { id: "backup", label: "Backup & Restore", icon: DatabaseBackup, requiredPerm: "backup:read" },
  { id: "staff", label: "Staff & Roles (স্টাফ ও রোল)", icon: Shield, requiredPerm: "staff:manage" },
];

const ORDER_STATUSES = ["প্রক্রিয়াধীন", "পাঠানো হয়েছে", "ডেলিভারি সম্পন্ন", "বাতিল"] as const;
const ICON_OPTIONS = ["Droplets", "Sprout", "Sparkles", "Leaf", "Nut", "Flame", "HeartPulse"] as const;
const COURIER_OPTIONS = ["Steadfast Express", "Pathao Courier", "RedX", "Sundarban Courier"] as const;

function autoSlug(input: string) {
  const ascii = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return ascii || `cat-${Date.now().toString(36)}`;
}

export function AdminPage() {
  const { products, categories, siteSettings, refreshSiteData, setInvoiceOrder } = useStore();
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginFieldsReady, setLoginFieldsReady] = useState(false);

  const [passModalOpen, setPassModalOpen] = useState(false);
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [changingPass, setChangingPass] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const authed = Boolean(currentUser);
  const hasPerm = (perm: string) => Boolean(currentUser?.permissions?.includes(perm));
  const allowedNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => Boolean(currentUser?.permissions?.includes(item.requiredPerm))),
    [currentUser]
  );

  const [analytics, setAnalytics] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [mediaList, setMediaList] = useState<any[]>([]);

  // Products state & filters
  const [prodQuery, setProdQuery] = useState("");
  const [prodCatFilter, setProdCatFilter] = useState("all");
  const [prodStockFilter, setProdStockFilter] = useState<"all" | "in" | "out">("all");
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<number | null>(null);
  const [confirmDeleteCatSlug, setConfirmDeleteCatSlug] = useState<string | null>(null);
  const [inlineCatOpen, setInlineCatOpen] = useState(false);
  const [inlineCatName, setInlineCatName] = useState("");
  const [inlineCatSlug, setInlineCatSlug] = useState("");
  const [galleryPickerOpen, setGalleryPickerOpen] = useState(false);
  const [uploadingProdImg, setUploadingProdImg] = useState(false);

  // Categories state
  const [newCatSlug, setNewCatSlug] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("Leaf");

  // Coupons state
  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponType, setNewCouponType] = useState<"percent" | "free_shipping">("percent");
  const [newCouponValue, setNewCouponValue] = useState(10);

  // Orders filter & courier draft edits
  const [orderFilter, setOrderFilter] = useState<string>("সব");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderDrafts, setOrderDrafts] = useState<Record<string, { courier: string; trackingCode: string; estimatedDelivery: string }>>({});

  useEffect(() => {
    const onUnauthorized = () => {
      setCurrentUser(null);
      setAnalytics(null);
      setOrders([]);
      setCoupons([]);
      toast.error("সেশন মেয়াদ শেষ হয়েছে বা অকার্যকর হয়েছে। অনুগ্রহ করে আবার লগইন করুন।");
    };
    window.addEventListener("shuddho-admin-unauthorized", onUnauthorized);
    return () => window.removeEventListener("shuddho-admin-unauthorized", onUnauthorized);
  }, []);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    adminApi
      .verify()
      .then((res) => {
        setCurrentUser(res.user);
        void loadAdminData(res.user);
      })
      .catch(() => {
        setAdminToken(null);
        setCurrentUser(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (allowedNavItems.length > 0 && !allowedNavItems.some((item) => item.id === activeTab)) {
      setActiveTab(allowedNavItems[0].id);
    }
  }, [allowedNavItems, activeTab]);

  const loadAdminData = async (userArg?: AdminUser | null) => {
    const activeUser = userArg ?? currentUser;
    const perms = new Set(activeUser?.permissions || []);
    try {
      const [a, o, c, m] = await Promise.all([
        perms.has("analytics:read") ? adminApi.getAnalytics() : Promise.resolve(null),
        perms.has("orders:read") ? adminApi.getOrders() : Promise.resolve([]),
        perms.has("coupons:read") ? adminApi.getCoupons() : Promise.resolve([]),
        perms.has("media:read") ? adminApi.getMedia() : Promise.resolve({ uploaded: [], builtin: [] }),
      ]);
      setAnalytics(a);
      setOrders(o);
      setCoupons(c);
      setMediaList([...(m.uploaded || []), ...(m.builtin || [])]);
      const drafts: Record<string, { courier: string; trackingCode: string; estimatedDelivery: string }> = {};
      for (const ord of o) {
        drafts[ord.id] = {
          courier: ord.courier || "Steadfast Express",
          trackingCode: ord.trackingCode || "",
          estimatedDelivery: ord.estimatedDelivery || "",
        };
      }
      setOrderDrafts(drafts);
    } catch (err: any) {
      toast.error(err.message || "অ্যাডমিন ডেটা লোড করা যায়নি");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await adminApi.login(username.trim(), password);
      setAdminToken(res.token);
      setCurrentUser(res.user);
      setPassword("");
      setActiveTab("dashboard");
      toast.success(`${res.user.fullName} — প্যানেলে স্বাগতম!`);
      await Promise.all([loadAdminData(res.user), refreshSiteData()]);
    } catch (err: any) {
      const msg = err.message || "লগইন ব্যর্থ হয়েছে";
      setLoginError(msg);
      toast.error(msg);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) {
      toast.error("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }
    if (newPass !== confirmPass) {
      toast.error("নতুন পাসওয়ার্ড ও নিশ্চিতকরণ পাসওয়ার্ড মিলছে না।");
      return;
    }
    setChangingPass(true);
    try {
      await adminApi.changePassword(currentPass, newPass);
      toast.success("পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!");
      setPassModalOpen(false);
      setCurrentPass("");
      setNewPass("");
      setConfirmPass("");
    } catch (err: any) {
      toast.error(err.message || "পাসওয়ার্ড পরিবর্তন করা যায়নি");
    } finally {
      setChangingPass(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setCurrentUser(null);
    setAnalytics(null);
    setOrders([]);
    setCoupons([]);
    setMediaList([]);
    setOrderDrafts({});
    setEditingProduct(null);
    setProdModalOpen(false);
    setPassModalOpen(false);
    setConfirmDeleteProductId(null);
    setConfirmDeleteCatSlug(null);
    toast.success("লগআউট সম্পন্ন হয়েছে");
  };

  const filteredProducts = useMemo(() => {
    const q = prodQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (prodCatFilter !== "all" && !p.category_slugs.includes(prodCatFilter)) return false;
      if (prodStockFilter === "in" && !p.in_stock) return false;
      if (prodStockFilter === "out" && p.in_stock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.origin.toLowerCase().includes(q) ||
        p.categories.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [products, prodQuery, prodCatFilter, prodStockFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== "সব" && o.status !== orderFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer?.name?.toLowerCase().includes(q) ||
        o.customer?.phone?.includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  const openCreateProduct = () => {
    const firstCat = categories[0] || { slug: "wellness", name: "সুস্থতা" };
    setEditingProduct({
      name: "",
      price: 500,
      regular_price: 550,
      category_slug: firstCat.slug,
      category_name: firstCat.name,
      origin: "বাংলাদেশ",
      thumbnail: "/images/hd/shuddho-ghee.jpg",
      images: ["/images/hd/shuddho-ghee.jpg"],
      default_variant: "৫০০ গ্রাম",
      short_description: "",
      description: "",
      in_stock: true,
      is_bestseller: false,
      is_hero: false,
      variants: [{ label: "৫০০ গ্রাম", price: 500, regular_price: 550 }],
    });
    setInlineCatOpen(false);
    setGalleryPickerOpen(false);
    setProdModalOpen(true);
  };

  const openEditProduct = (p: Product & { is_bestseller?: boolean; is_hero?: boolean }) => {
    setEditingProduct({
      id: p.id,
      name: p.name,
      price: p.price,
      regular_price: p.regular_price,
      category_slug: p.category_slugs[0] || "wellness",
      category_name: p.categories[0] || "সুস্থতা",
      origin: p.origin,
      thumbnail: p.thumbnail,
      images: p.images?.length ? [...p.images] : [p.thumbnail],
      default_variant: p.default_variant || p.variants?.[0]?.label || "৫০০ গ্রাম",
      short_description: p.short_description,
      description: p.description || "",
      in_stock: p.in_stock,
      is_bestseller: Boolean(p.is_bestseller),
      is_hero: Boolean(p.is_hero),
      variants: p.variants?.length
        ? p.variants.map((v) => ({ ...v }))
        : [{ label: p.default_variant || "৫০০ গ্রাম", price: p.price, regular_price: p.regular_price }],
    });
    setInlineCatOpen(false);
    setGalleryPickerOpen(false);
    setProdModalOpen(true);
  };

  const handleInlineCreateCategory = async () => {
    const name = inlineCatName.trim();
    const slug = (inlineCatSlug.trim() || autoSlug(name)).toLowerCase().replace(/[^a-z0-9-_]/g, "");
    if (!name || !slug) {
      toast.error("ক্যাটাগরির নাম ও ইংরেজি স্লাগ দিন");
      return;
    }
    try {
      await adminApi.saveCategory({ slug, name, icon: "Leaf", sort_order: categories.length + 1 });
      await refreshSiteData();
      setEditingProduct((prev: any) => ({
        ...prev,
        category_slug: slug,
        category_name: name,
      }));
      setInlineCatName("");
      setInlineCatSlug("");
      setInlineCatOpen(false);
      toast.success(`"${name}" ক্যাটাগরি তৈরি ও সিলেক্ট হয়েছে!`);
    } catch (err: any) {
      toast.error(err.message || "ক্যাটাগরি তৈরি করা যায়নি");
    }
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;
    setUploadingProdImg(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("ফাইল পড়া যায়নি"));
        reader.readAsDataURL(file);
      });
      const res = await adminApi.uploadImage(file.name, dataUrl);
      const nextImages = Array.from(new Set([res.url, ...(editingProduct.images || [])]));
      setEditingProduct({
        ...editingProduct,
        thumbnail: res.url,
        images: nextImages,
      });
      toast.success("ছবি আপলোড ও সেট হয়েছে!");
      await loadAdminData();
    } catch (err: any) {
      toast.error(err.message || "ছবি আপলোড ব্যর্থ");
    } finally {
      setUploadingProdImg(false);
      e.target.value = "";
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    try {
      const cat = categories.find((c) => c.slug === editingProduct.category_slug);
      const cleanVariants = (editingProduct.variants || [])
        .map((v: any) => ({
          label: String(v?.label || "").trim(),
          price: Math.max(1, Math.round(Number(v?.price) || Number(editingProduct.price) || 1)),
          regular_price: Math.max(
            1,
            Math.round(Number(v?.regular_price) || Number(v?.price) || Number(editingProduct.regular_price) || 1),
          ),
        }))
        .filter((v: any) => v.label.length > 0);
      const trimmedDefault = String(editingProduct.default_variant || "").trim();
      const syncedDefaultVariant =
        cleanVariants.length > 0 && !cleanVariants.some((v: any) => v.label === trimmedDefault)
          ? cleanVariants[0].label
          : trimmedDefault || cleanVariants[0]?.label || "৫০০ গ্রাম";
      const cleanImages = (editingProduct.images || [])
        .map((u: unknown) => String(u ?? "").trim())
        .filter(Boolean);
      const cleanThumb = String(editingProduct.thumbnail || "").trim() || cleanImages[0] || "/images/hd/shuddho-ghee.jpg";
      const payload = {
        ...editingProduct,
        thumbnail: cleanThumb,
        images: cleanImages.length > 0 ? cleanImages : [cleanThumb],
        default_variant: syncedDefaultVariant,
        variants: cleanVariants.length > 0 ? cleanVariants : undefined,
        category_name: cat?.name || editingProduct.category_name,
      };
      if (editingProduct.id) {
        await adminApi.updateProduct(editingProduct.id, payload);
        toast.success("পণ্য আপডেট হয়েছে!");
      } else {
        await adminApi.createProduct(payload);
        toast.success("নতুন পণ্য যুক্ত হয়েছে!");
      }
      setProdModalOpen(false);
      await Promise.all([refreshSiteData(), loadAdminData()]);
    } catch (err: any) {
      toast.error(err.message || "পণ্য সেভ করা যায়নি");
    }
  };

  const handleExportOrdersCsv = () => {
    const header = ["Order ID", "Date", "Customer", "Phone", "Total", "Status", "Courier", "Tracking"];
    const rows = orders.map((o) => [
      o.id,
      o.date,
      `"${(o.customer?.name || "").replace(/"/g, '""')}"`,
      o.customer?.phone || "",
      o.total,
      o.status,
      o.courier || "",
      o.trackingCode || "",
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shuddho-bazar-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Orders CSV ডাউনলোড হয়েছে");
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-bold text-[#0D3326]">
        লোড হচ্ছে...
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-12">
        <form
          onSubmit={handleLogin}
          autoComplete="off"
          className="w-full max-w-md rounded-3xl border-2 border-[#19674D]/75 bg-mint-fine-grid p-8 shadow-xl space-y-5"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0D3B2C] text-white">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0D3326]">Staff &amp; Admin Login</h1>
              <p className="text-xs text-[#2A4D40]">{siteSettings.brand.name} — রোল-ভিত্তিক স্টোর কন্ট্রোল</p>
            </div>
          </div>

          <label className="block text-xs font-bold text-[#0D3326]">
            ইউজারনেম (Username — ইমেইল নয়)
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2A4D40]" />
              <input
                type="text"
                name="shuddho_staff_handle"
                required
                readOnly={!loginFieldsReady}
                autoComplete="one-time-code"
                data-lpignore="true"
                data-1p-ignore="true"
                onFocus={() => setLoginFieldsReady(true)}
                onPointerDown={() => setLoginFieldsReady(true)}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (loginError) setLoginError("");
                }}
                placeholder="যেমন: admin"
                className="h-11 w-full rounded-xl border border-[#19674D]/65 bg-white pl-10 pr-3.5 text-sm font-medium focus:border-[#0D3B2C] focus:outline-none"
              />
            </div>
          </label>

          <label className="block text-xs font-bold text-[#0D3326]">
            পাসওয়ার্ড (Password)
            <div className="relative mt-1.5">
              <input
                type={showPass ? "text" : "password"}
                name="shuddho_staff_passkey"
                required
                readOnly={!loginFieldsReady}
                autoComplete="new-password"
                data-lpignore="true"
                data-1p-ignore="true"
                onFocus={() => setLoginFieldsReady(true)}
                onPointerDown={() => setLoginFieldsReady(true)}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (loginError) setLoginError("");
                }}
                placeholder="পাসওয়ার্ড লিখুন..."
                className="h-11 w-full rounded-xl border border-[#19674D]/65 bg-white pl-3.5 pr-10 text-sm font-medium focus:border-[#0D3B2C] focus:outline-none"
              />
              <button
                type="button"
                aria-label="পাসওয়ার্ড দেখুন"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#2A4D40]"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          {loginError && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
            >
              {loginError}
            </div>
          )}

          <button
            type="submit"
            disabled={loginLoading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0D3B2C] text-sm font-bold text-white hover:bg-[#175742] disabled:opacity-50"
          >
            {loginLoading ? "যাচাই হচ্ছে..." : "লগইন করুন"}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs text-[#2A4D40]">
            <span>অনুমোদিত স্টাফদের জন্য সংরক্ষিত</span>
            <Link to="/" className="font-bold text-[#0D3B2C] hover:underline">
              ← স্টোরে ফিরুন
            </Link>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#E2F1EC]">
      {sidebarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r-2 border-[#2A8C6A] bg-[#0D3B2C] text-[#F2FAF7] transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#2A8C6A]/50 px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E2F1EC] text-[#0D3B2C]">
              <Sprout className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-base font-bold leading-tight">{siteSettings.brand.name}</p>
              <p className="text-[10px] text-[#9EE0C7]">Admin Control Center</p>
            </div>
          </Link>
          <button
            type="button"
            aria-label="মেনু বন্ধ করুন"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {allowedNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                  if (item.id === "dashboard" || item.id === "orders" || item.id === "coupons") {
                    void loadAdminData();
                  }
                }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                  active
                    ? "bg-[#F2FAF7] text-[#0D3B2C] shadow-sm"
                    : "text-[#D8EFE7] hover:bg-[#175742] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[#2A8C6A]/50 p-3">
          {currentUser && (
            <div className="rounded-xl bg-[#144D3A] p-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-bold text-white">{currentUser.fullName}</p>
                <span className="shrink-0 rounded-full bg-[#9EE0C7] px-2 py-0.5 text-[10px] font-bold text-[#0D3B2C]">
                  {ROLE_META[currentUser.role]?.label || currentUser.role}
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[10px] text-[#BEEAD9]">@{currentUser.username}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setPassModalOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#3FA882]/70 bg-[#144D3A] py-2 text-xs font-bold text-[#E2F1EC] hover:bg-[#1E6D52]"
          >
            <KeyRound className="h-3.5 w-3.5" /> পাসওয়ার্ড পরিবর্তন
          </button>
          <Link
            to="/"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#3FA882] bg-[#175742] py-2 text-xs font-bold text-white hover:bg-[#1E6D52]"
          >
            <Store className="h-3.5 w-3.5" /> স্টোর দেখুন (Live)
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-300/40 py-2 text-xs font-bold text-red-200 hover:bg-red-900/40"
          >
            <LogOut className="h-3.5 w-3.5" /> লগআউট
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#19674D]/55 bg-[#EDF7F3]/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="মেনু খুলুন"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#19674D]/55 bg-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-lg font-bold text-[#0D3326] sm:text-xl">
              {allowedNavItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void Promise.all([refreshSiteData(), loadAdminData()])}
              title="ডেটা রিফ্রেশ করুন"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#19674D]/55 bg-white px-3 py-2 text-xs font-bold text-[#0D3326] hover:bg-[#E2F1EC]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">রিফ্রেশ</span>
            </button>
            <button
              type="button"
              onClick={() => setPassModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#19674D]/55 bg-white px-3 py-2 text-xs font-bold text-[#0D3326] hover:bg-[#E2F1EC]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">পাসওয়ার্ড পরিবর্তন</span>
            </button>
            {hasPerm("products:write") && (
              <button
                type="button"
                onClick={openCreateProduct}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#175742]"
              >
                <Plus className="h-3.5 w-3.5" /> নতুন পণ্য
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-6">
          {/* 1. DASHBOARD */}
          {activeTab === "dashboard" && hasPerm("analytics:read") && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid p-5 shadow-sm">
                  <p className="text-xs font-bold text-[#2A4D40]">মোট বিক্রি (Revenue)</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#0D3326]">
                    {formatBDT(analytics?.totalRevenue || 0)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid p-5 shadow-sm">
                  <p className="text-xs font-bold text-[#2A4D40]">মোট অর্ডার / পেন্ডিং</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#0D3326]">
                    {toBengaliNumber(analytics?.totalOrders || 0)}টি ({toBengaliNumber(analytics?.pendingOrders || 0)} পেন্ডিং)
                  </p>
                </div>
                <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid p-5 shadow-sm">
                  <p className="text-xs font-bold text-[#2A4D40]">মোট পণ্য / স্টক-আউট</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#0D3326]">
                    {toBengaliNumber(analytics?.totalProducts || products.length)}টি ({toBengaliNumber(analytics?.outOfStockCount || 0)} শেষ)
                  </p>
                </div>
                <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid p-5 shadow-sm">
                  <p className="text-xs font-bold text-[#2A4D40]">অপঠিত মেসেজ / সক্রিয় কুপন</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#0D3326]">
                    {toBengaliNumber(analytics?.unreadMessages || 0)} মেসেজ / {toBengaliNumber(analytics?.activeCoupons || 0)} কুপন
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-[#19674D]" />
                    <h3 className="font-display text-base font-bold text-[#0D3326]">অর্ডার স্ট্যাটাস সামারি</h3>
                  </div>
                  {[
                    { label: "প্রক্রিয়াধীন", count: analytics?.pendingOrders || 0, color: "bg-amber-500" },
                    { label: "পাঠানো হয়েছে", count: analytics?.shippedOrders || 0, color: "bg-blue-600" },
                    { label: "ডেলিভারি সম্পন্ন", count: analytics?.deliveredOrders || 0, color: "bg-[#0D3B2C]" },
                    { label: "বাতিল", count: analytics?.cancelledOrders || 0, color: "bg-red-500" },
                  ].map((s) => {
                    const pct = analytics?.totalOrders ? Math.round((s.count / analytics.totalOrders) * 100) : 0;
                    return (
                      <div key={s.label} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold text-[#0D3326]">
                          <span>{s.label}</span>
                          <span>{toBengaliNumber(s.count)}টি ({toBengaliNumber(pct)}%)</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#DCECE7]">
                          <div className={`h-full rounded-full ${s.color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5 space-y-3">
                  <h3 className="font-display text-base font-bold text-[#0D3326]">শীর্ষ বিক্রিত পণ্য (Top Products)</h3>
                  {(analytics?.topProducts || []).length === 0 ? (
                    <p className="text-xs text-[#2A4D40]">এখনো অর্ডার ডেটা নেই।</p>
                  ) : (
                    <div className="space-y-2">
                      {analytics.topProducts.map((tp: any) => (
                        <div key={tp.productId} className="flex items-center justify-between rounded-xl border border-[#19674D]/35 bg-white px-3.5 py-2.5 text-xs">
                          <span className="font-bold text-[#0D3326]">{tp.name}</span>
                          <span className="font-bold text-[#19674D]">
                            {toBengaliNumber(tp.unitsSold)}টি — {formatBDT(tp.revenue)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCTS */}
          {activeTab === "products" && hasPerm("products:write") && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2A4D40]" />
                    <input
                      value={prodQuery}
                      onChange={(e) => setProdQuery(e.target.value)}
                      placeholder="পণ্য বা উৎস খুঁজুন..."
                      className="h-10 w-full rounded-full border border-[#19674D]/60 bg-white pl-9 pr-4 text-xs"
                    />
                  </div>
                  <select
                    value={prodCatFilter}
                    onChange={(e) => setProdCatFilter(e.target.value)}
                    className="h-10 rounded-full border border-[#19674D]/60 bg-white px-3.5 text-xs font-bold text-[#0D3326]"
                  >
                    <option value="all">সকল ক্যাটাগরি</option>
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>{c.name}</option>
                    ))}
                  </select>
                  <select
                    value={prodStockFilter}
                    onChange={(e) => setProdStockFilter(e.target.value as any)}
                    className="h-10 rounded-full border border-[#19674D]/60 bg-white px-3.5 text-xs font-bold text-[#0D3326]"
                  >
                    <option value="all">সব স্টক</option>
                    <option value="in">In Stock</option>
                    <option value="out">Out of Stock</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={openCreateProduct}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#175742]"
                >
                  <Plus className="h-4 w-4" /> নতুন পণ্য যোগ করুন
                </button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#19674D]/65 bg-white shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#19674D]/30 bg-[#EDF7F3] text-[#0D3326]">
                    <tr>
                      <th className="p-3">পণ্য</th>
                      <th className="p-3">ক্যাটাগরি</th>
                      <th className="p-3">মূল্য</th>
                      <th className="p-3">স্ট্যাটাস টগল</th>
                      <th className="p-3 text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#19674D]/15">
                    {filteredProducts.map((p: any) => (
                      <tr key={p.id} className="hover:bg-[#F7FCF9]">
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            {p.thumbnail ? (
                              <img src={p.thumbnail} alt={p.name} className="h-10 w-10 rounded-lg object-cover border border-[#19674D]/25" />
                            ) : (
                              <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#19674D]/25 bg-[#EDF7F3] text-[#19674D]">
                                <Package className="h-4 w-4" />
                              </span>
                            )}
                            <div>
                              <p className="font-bold text-[#0D3326]">{p.name}</p>
                              <p className="text-[11px] text-[#2A4D40]">উৎস: {p.origin}</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 font-medium">{p.categories[0]}</td>
                        <td className="p-3 font-bold text-[#0D3326]">{formatBDT(p.price)}</td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminApi.patchProduct(p.id, { in_stock: !p.in_stock });
                                  await refreshSiteData();
                                  toast.success("স্টক স্ট্যাটাস আপডেট হয়েছে");
                                } catch (err: any) {
                                  toast.error(err?.message || "স্টক স্ট্যাটাস আপডেট করা যায়নি");
                                }
                              }}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                p.in_stock ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-800"
                              }`}
                            >
                              {p.in_stock ? "In Stock" : "Out of Stock"}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminApi.patchProduct(p.id, { is_bestseller: !p.is_bestseller });
                                  await refreshSiteData();
                                  toast.success("Best Seller আপডেট হয়েছে");
                                } catch (err: any) {
                                  toast.error(err?.message || "Best Seller আপডেট করা যায়নি");
                                }
                              }}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                p.is_bestseller ? "bg-amber-100 text-amber-900" : "bg-gray-100 text-gray-600"
                              }`}
                            >
                              Best Seller
                            </button>
                          </div>
                        </td>
                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#19674D]/45 px-2.5 py-1 font-bold text-[#0D3326] hover:bg-[#E2F1EC]"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> এডিট
                          </button>
                          {confirmDeleteProductId === p.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await adminApi.deleteProduct(p.id);
                                    setConfirmDeleteProductId(null);
                                    await Promise.all([refreshSiteData(), loadAdminData()]);
                                    toast.success("পণ্য ডিলিট হয়েছে");
                                  } catch (err: any) {
                                    toast.error(err.message);
                                  }
                                }}
                                className="rounded-lg bg-red-600 px-2.5 py-1 font-bold text-white hover:bg-red-700"
                              >
                                নিশ্চিত
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProductId(null)}
                                className="rounded-lg border border-gray-300 px-2 py-1 font-bold text-gray-700"
                              >
                                বাতিল
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              aria-label="পণ্য ডিলিট করুন"
                              onClick={() => setConfirmDeleteProductId(p.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 font-bold text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CATEGORIES (Full Edit, Icon, Active Toggle, Sort Order) */}
          {activeTab === "categories" && hasPerm("categories:write") && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanName = newCatName.trim();
                  if (!cleanName) {
                    toast.error("ক্যাটাগরির নাম লিখুন");
                    return;
                  }
                  try {
                    const slug = (newCatSlug.trim() || autoSlug(cleanName)).toLowerCase().replace(/[^a-z0-9-_]/g, "");
                    await adminApi.saveCategory({ slug, name: cleanName, icon: newCatIcon, sort_order: categories.length + 1 });
                    setNewCatSlug("");
                    setNewCatName("");
                    await refreshSiteData();
                    toast.success("ক্যাটাগরি সেভ হয়েছে!");
                  } catch (err: any) {
                    toast.error(err.message);
                  }
                }}
                className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5"
              >
                <label className="text-xs font-bold text-[#0D3326]">
                  নাম (বাংলা) *
                  <input
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="যেমন: জৈব আটা"
                    className="mt-1 block h-10 rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-xs font-bold text-[#0D3326]">
                  Slug (ইংরেজি, খালি রাখলে অটো হবে)
                  <input
                    value={newCatSlug}
                    onChange={(e) => setNewCatSlug(e.target.value)}
                    placeholder="organic-flour"
                    className="mt-1 block h-10 rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-xs font-bold text-[#0D3326]">
                  আইকন
                  <select
                    value={newCatIcon}
                    onChange={(e) => setNewCatIcon(e.target.value)}
                    className="mt-1 block h-10 rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm"
                  >
                    {ICON_OPTIONS.map((ic) => (
                      <option key={ic} value={ic}>{ic}</option>
                    ))}
                  </select>
                </label>
                <button type="submit" className="h-10 rounded-full bg-[#0D3B2C] px-5 text-xs font-bold text-white hover:bg-[#175742]">
                  + ক্যাটাগরি যোগ
                </button>
              </form>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((c) => (
                  <div key={c.slug} className="rounded-2xl border border-[#19674D]/55 bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        key={`${c.slug}-${c.name}`}
                        defaultValue={c.name}
                        onBlur={async (e) => {
                          const val = e.target.value.trim();
                          if (val && val !== c.name) {
                            try {
                              await adminApi.patchCategory(c.slug, { name: val });
                              await refreshSiteData();
                              toast.success("ক্যাটাগরি নাম আপডেট হয়েছে");
                            } catch (err: any) {
                              toast.error(err?.message || "ক্যাটাগরি আপডেট করা যায়নি");
                            }
                          }
                        }}
                        className="flex-1 rounded-lg border border-[#19674D]/35 px-2.5 py-1 text-sm font-bold text-[#0D3326]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminApi.patchCategory(c.slug, { active: !c.active });
                            await refreshSiteData();
                            toast.success(c.active ? "ক্যাটাগরি লুকানো হয়েছে" : "ক্যাটাগরি সক্রিয় হয়েছে");
                          } catch (err: any) {
                            toast.error(err?.message || "স্ট্যাটাস পরিবর্তন করা যায়নি");
                          }
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          c.active !== false ? "bg-emerald-100 text-emerald-900" : "bg-gray-200 text-gray-700"
                        }`}
                      >
                        {c.active !== false ? "সক্রিয়" : "লুকানো"}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#2A4D40]">
                      <span>slug: {c.slug}</span>
                      <div className="flex items-center gap-2">
                        <select
                          value={c.icon}
                          onChange={async (e) => {
                            try {
                              await adminApi.patchCategory(c.slug, { icon: e.target.value });
                              await refreshSiteData();
                              toast.success("আইকন আপডেট হয়েছে");
                            } catch (err: any) {
                              toast.error(err?.message || "আইকন আপডেট করা যায়নি");
                            }
                          }}
                          className="rounded-lg border border-[#19674D]/35 bg-[#EDF7F3] px-2 py-1 text-[11px] font-bold"
                        >
                          {ICON_OPTIONS.map((ic) => (
                            <option key={ic} value={ic}>{ic}</option>
                          ))}
                        </select>
                        {confirmDeleteCatSlug === c.slug ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminApi.deleteCategory(c.slug);
                                  setConfirmDeleteCatSlug(null);
                                  await refreshSiteData();
                                  toast.success("ক্যাটাগরি ডিলিট হয়েছে");
                                } catch (err: any) {
                                  toast.error(err?.message || "ক্যাটাগরি ডিলিট করা যায়নি");
                                }
                              }}
                              className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                            >
                              নিশ্চিত
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCatSlug(null)}
                              className="rounded-lg border border-gray-300 px-2 py-1 text-[11px] font-bold text-gray-700"
                            >
                              বাতিল
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            aria-label="ক্যাটাগরি ডিলিট করুন"
                            onClick={() => setConfirmDeleteCatSlug(c.slug)}
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. ORDERS (Full Details, Courier, Tracking, Print Invoice) */}
          {activeTab === "orders" && hasPerm("orders:read") && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {["সব", ...ORDER_STATUSES].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderFilter(st)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                        orderFilter === st
                          ? "bg-[#0D3B2C] text-white"
                          : "border border-[#19674D]/55 bg-white text-[#0D3326]"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ORD / ফোন খুঁজুন..."
                    className="h-9 rounded-full border border-[#19674D]/55 bg-white px-3.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleExportOrdersCsv}
                    className="rounded-full border border-[#19674D]/65 bg-white px-3.5 py-2 text-xs font-bold text-[#0D3326] hover:bg-[#EDF7F3]"
                  >
                    CSV ডাউনলোড
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {filteredOrders.map((o) => {
                  const draft = orderDrafts[o.id] || {
                    courier: o.courier || "Steadfast Express",
                    trackingCode: o.trackingCode || "",
                    estimatedDelivery: o.estimatedDelivery || "",
                  };
                  return (
                    <div key={o.id} className="rounded-2xl border border-[#19674D]/60 bg-white p-5 shadow-sm space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-base font-bold text-[#0D3326]">
                            {o.id} — {formatBDT(o.total)}{" "}
                            <span className="ml-2 rounded-full bg-[#E2F1EC] px-2.5 py-0.5 text-[11px] text-[#0D3326]">
                              {o.customer?.paymentMethod?.toUpperCase()}
                              {o.customer?.paymentTrxId ? ` (${o.customer.paymentTrxId})` : ""}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-[#2A4D40]">
                            {o.customer?.name} ({o.customer?.phone}) • {o.customer?.address}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={o.status}
                            disabled={!hasPerm("orders:write")}
                            onChange={async (e) => {
                              try {
                                await adminApi.updateOrder(o.id, { status: e.target.value });
                                await loadAdminData();
                                toast.success(`${o.id} স্ট্যাটাস আপডেট হয়েছে`);
                              } catch (err: any) {
                                toast.error(err?.message || "স্ট্যাটাস আপডেট করা যায়নি");
                              }
                            }}
                            className="h-9 rounded-xl border border-[#19674D]/65 bg-[#EDF7F3] px-3 text-xs font-bold text-[#0D3326]"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(o)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#19674D]/65 bg-[#F3FAF7] px-3 text-xs font-bold text-[#0D3326] hover:bg-[#DCECE7]"
                          >
                            <FileText className="h-3.5 w-3.5" /> চালানপত্র / Print
                          </button>
                        </div>
                      </div>

                      {/* Ordered Items */}
                      <div className="flex flex-wrap gap-2 rounded-xl border border-[#19674D]/25 bg-[#F7FCF9] p-2.5">
                        {(o.items || []).map((it: any, idx: number) => (
                          <span key={idx} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#0D3326] border border-[#19674D]/20">
                            {it.name} ({it.variantLabel}) × {toBengaliNumber(it.quantity)} = {formatBDT(it.unitPrice * it.quantity)}
                          </span>
                        ))}
                      </div>

                      {/* Courier & Tracking Editor */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Truck className="h-4 w-4 text-[#19674D]" />
                        <select
                          value={draft.courier}
                          onChange={(e) =>
                            setOrderDrafts({ ...orderDrafts, [o.id]: { ...draft, courier: e.target.value } })
                          }
                          className="h-8 rounded-lg border border-[#19674D]/45 bg-white px-2.5 text-xs font-bold"
                        >
                          {COURIER_OPTIONS.map((cr) => (
                            <option key={cr} value={cr}>{cr}</option>
                          ))}
                        </select>
                        <input
                          value={draft.trackingCode}
                          onChange={(e) =>
                            setOrderDrafts({ ...orderDrafts, [o.id]: { ...draft, trackingCode: e.target.value } })
                          }
                          placeholder="Tracking Code (SF-...)"
                          className="h-8 rounded-lg border border-[#19674D]/45 bg-white px-2.5 text-xs"
                        />
                        <input
                          value={draft.estimatedDelivery}
                          onChange={(e) =>
                            setOrderDrafts({ ...orderDrafts, [o.id]: { ...draft, estimatedDelivery: e.target.value } })
                          }
                          placeholder="সম্ভাব্য ডেলিভারি সময়"
                          className="h-8 flex-1 min-w-[160px] rounded-lg border border-[#19674D]/45 bg-white px-2.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={!hasPerm("orders:write")}
                          onClick={async () => {
                            try {
                              await adminApi.updateOrder(o.id, draft);
                              await loadAdminData();
                              toast.success("কুরিয়ার ও ট্র্যাকিং আপডেট হয়েছে!");
                            } catch (err: any) {
                              toast.error(err?.message || "কুরিয়ার আপডেট করা যায়নি");
                            }
                          }}
                          className="h-8 rounded-full bg-[#0D3B2C] px-3.5 text-xs font-bold text-white hover:bg-[#175742]"
                        >
                          কুরিয়ার সেভ
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. COUPONS */}
          {activeTab === "coupons" && hasPerm("coupons:read") && (
            <div className="space-y-5">
              {hasPerm("coupons:write") ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await adminApi.saveCoupon({
                        code: newCouponCode,
                        type: newCouponType,
                        value: newCouponValue,
                      });
                      setNewCouponCode("");
                      await loadAdminData();
                      toast.success("কুপন যুক্ত হয়েছে!");
                    } catch (err: any) {
                      toast.error(err.message);
                    }
                  }}
                  className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#19674D]/65 bg-mint-fine-grid-soft p-5"
                >
                  <label className="text-xs font-bold text-[#0D3326]">
                    কুপন কোড
                    <input
                      required
                      value={newCouponCode}
                      onChange={(e) => setNewCouponCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                      placeholder="EID15"
                      className="mt-1 block h-10 rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm uppercase"
                    />
                  </label>
                  <label className="text-xs font-bold text-[#0D3326]">
                    ধরন
                    <select
                      value={newCouponType}
                      onChange={(e) => setNewCouponType(e.target.value as any)}
                      className="mt-1 block h-10 rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm"
                    >
                      <option value="percent">শতাংশ ছাড় (%)</option>
                      <option value="free_shipping">ফ্রি ডেলিভারি</option>
                    </select>
                  </label>
                  {newCouponType === "percent" && (
                    <label className="text-xs font-bold text-[#0D3326]">
                      ছাড় (%)
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={newCouponValue}
                        onChange={(e) => setNewCouponValue(Number(e.target.value))}
                        className="mt-1 block h-10 w-24 rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm"
                      />
                    </label>
                  )}
                  <button type="submit" className="h-10 rounded-full bg-[#0D3B2C] px-5 text-xs font-bold text-white hover:bg-[#175742]">
                    + কুপন তৈরি
                  </button>
                </form>
              ) : (
                <div className="rounded-2xl border border-[#19674D]/45 bg-mint-fine-grid-soft px-4 py-3 text-xs font-semibold text-[#2A4D40]">
                  আপনি বর্তমানে সক্রিয় কুপনগুলো শুধুমাত্র দেখতে পারবেন (Read-Only)। কুপন তৈরি বা পরিবর্তন করতে Admin বা Manager রোল প্রয়োজন।
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {coupons.map((cp) => (
                  <div key={cp.code} className="flex items-center justify-between rounded-2xl border border-[#19674D]/55 bg-white p-4">
                    <div>
                      <p className="font-display text-base font-bold text-[#0D3326]">{cp.code}</p>
                      <p className="text-xs text-[#2A4D40]">
                        {cp.type === "free_shipping" ? "ফ্রি ডেলিভারি" : `${toBengaliNumber(cp.value)}% ছাড়`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {hasPerm("coupons:write") ? (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminApi.toggleCoupon(cp.code, !cp.active);
                                await loadAdminData();
                                toast.success(cp.active ? `${cp.code} বন্ধ করা হয়েছে` : `${cp.code} সক্রিয় করা হয়েছে`);
                              } catch (err: any) {
                                toast.error(err?.message || "কুপন আপডেট করা যায়নি");
                              }
                            }}
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              cp.active ? "bg-emerald-100 text-emerald-900" : "bg-gray-200 text-gray-700"
                            }`}
                          >
                            {cp.active ? "সক্রিয়" : "বন্ধ"}
                          </button>
                          <button
                            type="button"
                            aria-label="কুপন ডিলিট করুন"
                            onClick={async () => {
                              try {
                                await adminApi.deleteCoupon(cp.code);
                                await loadAdminData();
                                toast.success(`${cp.code} ডিলিট হয়েছে`);
                              } catch (err: any) {
                                toast.error(err?.message || "কুপন ডিলিট করা যায়নি");
                              }
                            }}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            cp.active ? "bg-emerald-100 text-emerald-900" : "bg-gray-200 text-gray-700"
                          }`}
                        >
                          {cp.active ? "সক্রিয়" : "বন্ধ"}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6-10 MODULES */}
          {activeTab === "cms" && hasPerm("settings:write") && (
            <AdminCmsTab siteSettings={siteSettings} onSaved={refreshSiteData} />
          )}
          {activeTab === "media" && hasPerm("media:read") && <AdminMediaTab />}
          {activeTab === "inbox" && hasPerm("inbox:read") && <AdminInboxReviewsTab />}
          {activeTab === "backup" && hasPerm("backup:read") && (
            <AdminBackupTab onRestored={async () => { await Promise.all([refreshSiteData(), loadAdminData()]); }} />
          )}
          {activeTab === "staff" && hasPerm("staff:manage") && currentUser && (
            <AdminStaffTab
              currentUserId={currentUser.id}
              onProfileUpdated={async () => {
                try {
                  const v = await adminApi.verify();
                  setCurrentUser(v.user);
                  await loadAdminData(v.user);
                } catch {
                  // ignore
                }
              }}
            />
          )}
        </main>
      </div>

      <InvoiceDialog />

      {/* Change Password Modal (All Roles) */}
      {passModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleChangePassword}
            className="w-full max-w-md rounded-3xl border-2 border-[#19674D] bg-[#F3FAF7] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-[#0D3B2C]" />
                <h2 className="font-display text-lg font-bold text-[#0D3326]">পাসওয়ার্ড পরিবর্তন</h2>
              </div>
              <button type="button" onClick={() => setPassModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {currentUser && (
              <p className="text-xs text-[#2A4D40]">
                অ্যাকাউন্ট: <span className="font-bold text-[#0D3326]">@{currentUser.username}</span> ({ROLE_META[currentUser.role]?.label})
              </p>
            )}
            <label className="block text-xs font-bold text-[#0D3326]">
              বর্তমান পাসওয়ার্ড *
              <div className="relative mt-1">
                <input
                  type={showCurrentPass ? "text" : "password"}
                  required
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#19674D]/55 bg-white pl-3 pr-9 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#2A4D40]"
                >
                  {showCurrentPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
            <label className="block text-xs font-bold text-[#0D3326]">
              নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *
              <div className="relative mt-1">
                <input
                  type={showNewPass ? "text" : "password"}
                  required
                  minLength={6}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#19674D]/55 bg-white pl-3 pr-9 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#2A4D40]"
                >
                  {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
            <label className="block text-xs font-bold text-[#0D3326]">
              নতুন পাসওয়ার্ড নিশ্চিত করুন *
              <input
                type={showNewPass ? "text" : "password"}
                required
                minLength={6}
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPassModalOpen(false)}
                className="rounded-full border border-[#19674D]/55 px-4 py-2 text-xs font-bold text-[#0D3326]"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={changingPass}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-5 py-2 text-xs font-bold text-white hover:bg-[#175742] disabled:opacity-50"
              >
                <Check className="h-4 w-4" /> {changingPass ? "পরিবর্তন হচ্ছে..." : "পাসওয়ার্ড আপডেট"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add/Edit Product Modal (Full Zero-Gap) */}
      {prodModalOpen && editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveProduct}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border-2 border-[#19674D] bg-[#F3FAF7] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#0D3326]">
                {editingProduct.id ? "পণ্য এডিট করুন" : "নতুন পণ্য যোগ করুন"}
              </h2>
              <button type="button" onClick={() => setProdModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-bold text-[#0D3326] sm:col-span-2">
                পণ্যের নাম *
                <input
                  required
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
                />
              </label>

              <label className="text-xs font-bold text-[#0D3326]">
                বিক্রয় মূল্য (৳) *
                <input
                  type="number"
                  min={1}
                  required
                  value={editingProduct.price}
                  onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-bold text-[#0D3326]">
                রেগুলার মূল্য (৳)
                <input
                  type="number"
                  min={1}
                  value={editingProduct.regular_price}
                  onChange={(e) => setEditingProduct({ ...editingProduct, regular_price: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
                />
              </label>

              {/* Category + Inline New Category Creator */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0D3326]">ক্যাটাগরি *</span>
                  <button
                    type="button"
                    onClick={() => setInlineCatOpen((v) => !v)}
                    className="text-[11px] font-bold text-[#19674D] hover:underline"
                  >
                    {inlineCatOpen ? "বন্ধ করুন" : "+ নতুন ক্যাটাগরি"}
                  </button>
                </div>
                <select
                  value={editingProduct.category_slug}
                  onChange={(e) => setEditingProduct({ ...editingProduct, category_slug: e.target.value })}
                  className="w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm font-medium"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
                {inlineCatOpen && (
                  <div className="rounded-xl border border-[#19674D]/45 bg-white p-2.5 space-y-2">
                    <input
                      value={inlineCatName}
                      onChange={(e) => setInlineCatName(e.target.value)}
                      placeholder="নতুন ক্যাটাগরির নাম (বাংলা)"
                      className="h-8 w-full rounded-lg border border-[#19674D]/40 px-2.5 text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        value={inlineCatSlug}
                        onChange={(e) => setInlineCatSlug(e.target.value)}
                        placeholder="ইংরেজি slug (ঐচ্ছিক)"
                        className="h-8 flex-1 rounded-lg border border-[#19674D]/40 px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleInlineCreateCategory}
                        className="h-8 rounded-lg bg-[#0D3B2C] px-3 text-xs font-bold text-white"
                      >
                        যোগ করুন
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-bold text-[#0D3326]">
                  উৎস (Origin)
                  <input
                    value={editingProduct.origin}
                    onChange={(e) => setEditingProduct({ ...editingProduct, origin: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-bold text-[#0D3326]">
                  ডিফল্ট ভ্যারিয়েন্ট
                  <input
                    value={editingProduct.default_variant}
                    onChange={(e) => setEditingProduct({ ...editingProduct, default_variant: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
                  />
                </label>
              </div>

              {/* Thumbnail + Direct Upload + Gallery Picker */}
              <div className="sm:col-span-2 rounded-2xl border border-[#19674D]/45 bg-white p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0D3326]">পণ্যের ছবি (মূল ছবি ও গ্যালারি)</span>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#0D3B2C] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#175742]">
                      <Upload className="h-3 w-3" />
                      <span>{uploadingProdImg ? "আপলোড হচ্ছে..." : "ছবি আপলোড"}</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleProductImageUpload} disabled={uploadingProdImg} />
                    </label>
                    <button
                      type="button"
                      onClick={() => setGalleryPickerOpen((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#19674D]/55 bg-[#EDF7F3] px-3 py-1.5 text-[11px] font-bold text-[#0D3326]"
                    >
                      <ImageIcon className="h-3 w-3" /> গ্যালারি থেকে বাছাই
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {editingProduct.thumbnail ? (
                    <img
                      src={editingProduct.thumbnail}
                      alt="Preview"
                      className="h-14 w-14 shrink-0 rounded-xl border border-[#19674D]/35 object-cover"
                    />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#19674D]/35 bg-[#EDF7F3] text-[#19674D]">
                      <ImageIcon className="h-5 w-5" />
                    </span>
                  )}
                  <input
                    value={editingProduct.thumbnail}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        thumbnail: e.target.value,
                        images: [e.target.value, ...(editingProduct.images || []).slice(1)],
                      })
                    }
                    placeholder="/images/hd/..."
                    className="h-10 flex-1 rounded-xl border border-[#19674D]/45 px-3 text-xs"
                  />
                </div>

                {galleryPickerOpen && (
                  <div className="grid max-h-40 grid-cols-5 gap-2 overflow-y-auto rounded-xl border border-[#19674D]/30 bg-[#F7FCF9] p-2 sm:grid-cols-8">
                    {mediaList.map((m) => (
                      <button
                        key={m.url}
                        type="button"
                        onClick={() => {
                          const nextImgs = Array.from(new Set([m.url, ...(editingProduct.images || [])]));
                          setEditingProduct({ ...editingProduct, thumbnail: m.url, images: nextImgs });
                          setGalleryPickerOpen(false);
                        }}
                        className="overflow-hidden rounded-lg border border-[#19674D]/40 hover:ring-2 hover:ring-[#0D3B2C]"
                      >
                        <img src={m.url} alt={m.filename} className="h-12 w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Multi-image gallery strip */}
                <div className="flex flex-wrap items-center gap-2">
                  {(editingProduct.images || []).map((imgUrl: string, idx: number) => (
                    <div key={idx} className="relative flex items-center gap-1 rounded-lg border border-[#19674D]/30 bg-[#EDF7F3] p-1">
                      <img src={imgUrl} alt="" className="h-9 w-9 rounded object-cover" />
                      {(editingProduct.images || []).length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = editingProduct.images.filter((_: string, i: number) => i !== idx);
                            setEditingProduct({
                              ...editingProduct,
                              images: next,
                              thumbnail: idx === 0 ? next[0] : editingProduct.thumbnail,
                            });
                          }}
                          className="text-red-600 hover:text-red-800"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <label className="text-xs font-bold text-[#0D3326] sm:col-span-2">
                সংক্ষিপ্ত বিবরণ
                <textarea
                  rows={2}
                  value={editingProduct.short_description}
                  onChange={(e) => setEditingProduct({ ...editingProduct, short_description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
                />
              </label>

              <label className="text-xs font-bold text-[#0D3326] sm:col-span-2">
                বিস্তারিত বিবরণ (Full Description)
                <textarea
                  rows={3}
                  value={editingProduct.description}
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#19674D]/55 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>

            {/* Status Checkboxes */}
            <div className="flex flex-wrap gap-4 rounded-xl border border-[#19674D]/35 bg-white px-4 py-2.5 text-xs font-bold text-[#0D3326]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.in_stock)}
                  onChange={(e) => setEditingProduct({ ...editingProduct, in_stock: e.target.checked })}
                />
                স্টকে আছে (In Stock)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.is_bestseller)}
                  onChange={(e) => setEditingProduct({ ...editingProduct, is_bestseller: e.target.checked })}
                />
                সেরা বিক্রিত (Best Seller)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.is_hero)}
                  onChange={(e) => setEditingProduct({ ...editingProduct, is_hero: e.target.checked })}
                />
                হিরো ক্যারোসেল (Featured)
              </label>
            </div>

            {/* Variants Builder with Regular Price */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0D3326]">ভ্যারিয়েন্ট (নাম, বিক্রয় মূল্য ও রেগুলার মূল্য)</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingProduct({
                      ...editingProduct,
                      variants: [...editingProduct.variants, { label: "১ কেজি", price: editingProduct.price, regular_price: editingProduct.regular_price }],
                    })
                  }
                  className="text-xs font-bold text-[#19674D] hover:underline"
                >
                  + ভ্যারিয়েন্ট যোগ
                </button>
              </div>
              {editingProduct.variants.map((v: any, idx: number) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    required
                    value={v.label}
                    onChange={(e) => {
                      const next = editingProduct.variants.map((item: any, i: number) =>
                        i === idx ? { ...item, label: e.target.value } : item
                      );
                      setEditingProduct({ ...editingProduct, variants: next });
                    }}
                    placeholder="যেমন: ৫০০ গ্রাম"
                    className="h-9 flex-1 rounded-xl border border-[#19674D]/45 bg-white px-3 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    required
                    value={v.price}
                    onChange={(e) => {
                      const next = editingProduct.variants.map((item: any, i: number) =>
                        i === idx ? { ...item, price: Number(e.target.value) } : item
                      );
                      setEditingProduct({ ...editingProduct, variants: next });
                    }}
                    placeholder="বিক্রয় দাম"
                    className="h-9 w-24 rounded-xl border border-[#19674D]/45 bg-white px-3 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    required
                    value={v.regular_price ?? v.price}
                    onChange={(e) => {
                      const next = editingProduct.variants.map((item: any, i: number) =>
                        i === idx ? { ...item, regular_price: Number(e.target.value) } : item
                      );
                      setEditingProduct({ ...editingProduct, variants: next });
                    }}
                    placeholder="আগের দাম"
                    className="h-9 w-24 rounded-xl border border-[#19674D]/45 bg-white px-3 text-xs"
                  />
                  {editingProduct.variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProduct({
                          ...editingProduct,
                          variants: editingProduct.variants.filter((_: any, i: number) => i !== idx),
                        })
                      }
                      className="text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="rounded-full border border-[#19674D]/55 px-4 py-2 text-xs font-bold text-[#0D3326]"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3B2C] px-5 py-2 text-xs font-bold text-white hover:bg-[#175742]"
              >
                <Check className="h-4 w-4" /> সেভ করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
