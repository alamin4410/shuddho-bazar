import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ChevronDown, FileText, Home, MapPin, Tag, X } from "lucide-react";
import { toast } from "sonner";
import { getVariantPrice, type Order, type OrderCustomer, useStore } from "@/context/StoreContext";
import { formatBDT, isValidBdPhone, isValidEmail, normalizeBdPhone, toBengaliNumber } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface GeoDivision {
  id: string;
  name: string;
  bn: string;
}
interface GeoDistrict {
  id: string;
  division_id: string;
  name: string;
  bn: string;
}
interface GeoUpazila {
  id: string;
  district_id: string;
  name: string;
  bn: string;
}
interface GeoUnion {
  id: string;
  upazila_id: string;
  name: string;
  bn: string;
}
interface GeoDataset {
  divisions: GeoDivision[];
  districts: GeoDistrict[];
  upazilas: GeoUpazila[];
  unions: GeoUnion[];
}

interface SelectOption {
  value: string;
  label: string;
}

function LocationSelect({
  label,
  value,
  placeholder,
  options,
  disabled,
  hasError,
  buttonRef,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  options: SelectOption[];
  disabled?: boolean;
  hasError?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    const currentIdx = options.findIndex((o) => o.value === value);
    setHighlightedIdx(currentIdx >= 0 ? currentIdx : 0);

    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open, options, value]);

  useEffect(() => {
    if (!open || highlightedIdx < 0 || !listRef.current) return;
    const optionEls = listRef.current.querySelectorAll<HTMLElement>('[role="option"]');
    optionEls[highlightedIdx]?.scrollIntoView({ block: "nearest" });
  }, [open, highlightedIdx]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled || options.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightedIdx((prev) => (prev + 1) % options.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightedIdx((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if (e.key === "Home" && open) {
      e.preventDefault();
      setHighlightedIdx(0);
    } else if (e.key === "End" && open) {
      e.preventDefault();
      setHighlightedIdx(options.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      if (!open) {
        setOpen(true);
      } else {
        if (highlightedIdx >= 0 && options[highlightedIdx]) {
          onChange(options[highlightedIdx].value);
        }
        setOpen(false);
      }
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent) => {
    if (e.key === " ") {
      e.preventDefault();
    }
  };

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={boxRef} className="relative" onKeyDown={handleKeyDown} onKeyUp={handleKeyUp}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={hasError || undefined}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border bg-mint-fine-grid-soft pl-3.5 pr-2 text-left text-sm font-semibold text-[#0D3326] transition-colors hover:border-[#0D4A36] hover:bg-[#E7F4EF] focus:border-[#072B1F] focus:outline-none focus:ring-2 focus:ring-[#19674D]/25 disabled:cursor-not-allowed disabled:opacity-60 ${
          hasError ? "border-red-600 ring-1 ring-red-500/40" : "border-[#19674D]/75"
        }`}
      >
        <span className={`truncate py-0.5 leading-normal ${selected ? "text-[#0D3326]" : "text-[#2A4D40]/80"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span
          aria-hidden="true"
          className="ml-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#19674D]/65 bg-[#C1E1D6] text-[#073123]"
        >
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>

      {open && !disabled && options.length > 0 && (
        <ul
          ref={listRef}
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-[#19674D]/80 bg-[#EDF7F3] p-1 shadow-lg"
        >
          {options.map((opt, idx) => {
            const active = opt.value === value;
            const highlighted = idx === highlightedIdx;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex min-h-[44px] w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[#073123] text-white"
                      : highlighted
                        ? "bg-[#C1E1D6] text-[#0D3326]"
                        : "text-[#0D3326] hover:bg-[#C1E1D6]"
                  }`}
                >
                  {opt.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CheckoutPage() {
  const {
    products,
    siteSettings,
    cart,
    subtotal,
    discount,
    appliedCoupon,
    couponLoading,
    applyCoupon,
    removeCoupon,
    addresses,
    getShippingFee,
    placeOrder,
    setInvoiceOrder,
  } = useStore();

  const [geo, setGeo] = useState<GeoDataset | null>(null);
  const [geoError, setGeoError] = useState(false);
  const [geoLoading, setGeoLoading] = useState(true);
  const [divisionId, setDivisionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [upazilaId, setUpazilaId] = useState("");
  const [unionId, setUnionId] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<OrderCustomer["paymentMethod"]>("cod");
  const [paymentNumber, setPaymentNumber] = useState("");
  const [paymentTrxId, setPaymentTrxId] = useState("");
  const [note, setNote] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const divisionBtnRef = useRef<HTMLButtonElement>(null);
  const districtBtnRef = useRef<HTMLButtonElement>(null);
  const upazilaBtnRef = useRef<HTMLButtonElement>(null);
  const unionBtnRef = useRef<HTMLButtonElement>(null);
  const addressRef = useRef<HTMLInputElement>(null);
  const paymentNumberRef = useRef<HTMLInputElement>(null);
  const paymentTrxIdRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const didPrefillRef = useRef(false);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const loadGeo = useCallback(async () => {
    setGeoLoading(true);
    setGeoError(false);
    try {
      const res = await fetch("/data/bd-locations.json");
      if (!res.ok) throw new Error("Failed to load locations");
      const data = (await res.json()) as GeoDataset;
      if (!data || !Array.isArray(data.divisions)) throw new Error("Invalid location data");
      setGeo(data);
    } catch {
      setGeoError(true);
    } finally {
      setGeoLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGeo();
  }, [loadGeo]);

  useEffect(() => {
    if (didPrefillRef.current || addresses.length === 0) return;
    const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
    if (!defaultAddr) return;
    didPrefillRef.current = true;
    setAddress(defaultAddr.street);
    setDivisionId(defaultAddr.divisionId || "");
    setDistrictId(defaultAddr.districtId || "");
    setUpazilaId(defaultAddr.upazilaId || "");
    setUnionId(defaultAddr.unionId || "");
  }, [addresses]);

  const districts = useMemo(
    () => (geo && divisionId ? geo.districts.filter((d) => d.division_id === divisionId) : []),
    [geo, divisionId]
  );

  const upazilas = useMemo(
    () => (geo && districtId ? geo.upazilas.filter((u) => u.district_id === districtId) : []),
    [geo, districtId]
  );

  const unions = useMemo(
    () => (geo && upazilaId ? geo.unions.filter((un) => un.upazila_id === upazilaId) : []),
    [geo, upazilaId]
  );

  const selectedDivision = geo?.divisions.find((d) => d.id === divisionId);
  const selectedDistrict = districts.find((d) => d.id === districtId);
  const selectedUpazila = upazilas.find((u) => u.id === upazilaId);
  const selectedUnion = unions.find((un) => un.id === unionId);

  const area: "dhaka" | "outside" =
    !selectedDistrict || selectedDistrict.name.toLowerCase() === "dhaka" ? "dhaka" : "outside";

  const shipping = getShippingFee(area);
  const total = Math.max(0, subtotal - discount + shipping);

  const handleDivisionChange = (val: string) => {
    setDivisionId(val);
    setDistrictId("");
    setUpazilaId("");
    setUnionId("");
    clearFieldError("division");
    clearFieldError("district");
    clearFieldError("upazila");
    clearFieldError("union");
  };

  const handleDistrictChange = (val: string) => {
    setDistrictId(val);
    setUpazilaId("");
    setUnionId("");
    clearFieldError("district");
    clearFieldError("upazila");
    clearFieldError("union");
  };

  const handleUpazilaChange = (val: string) => {
    setUpazilaId(val);
    setUnionId("");
    clearFieldError("upazila");
    clearFieldError("union");
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let digitsOnly = e.target.value.replace(/[^\d০-৯]/g, "");
    if (/^(880|৮৮০)/.test(digitsOnly) && digitsOnly.length > 11) {
      digitsOnly = digitsOnly.slice(2);
    }
    setPhone(digitsOnly.slice(0, 11));
    clearFieldError("phone");
  };

  const handleApplyCoupon = async () => {
    if (couponLoading) return;
    const res = await applyCoupon(couponInput);
    setCouponMsg({ ok: res.ok, text: res.message });
    if (res.ok) setCouponInput("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const normalizedPhone = normalizeBdPhone(trimmedPhone);
    const trimmedEmail = email.trim();
    const trimmedAddress = address.trim();
    const trimmedPaymentNumber = paymentNumber.trim();
    const trimmedPaymentTrxId = paymentTrxId.trim();

    const nextErrors: Record<string, string> = {};
    let firstInvalidEl: HTMLElement | null = null;
    const setErr = (key: string, msg: string, el: HTMLElement | null) => {
      nextErrors[key] = msg;
      if (!firstInvalidEl && el) {
        firstInvalidEl = el;
      }
    };

    if (!trimmedName) {
      setErr("name", "অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।", nameRef.current);
    } else if (trimmedName.length > 120) {
      setErr("name", "নাম সর্বোচ্চ ১২০ অক্ষরের মধ্যে হতে হবে।", nameRef.current);
    }
    if (!trimmedPhone) {
      setErr("phone", "অনুগ্রহ করে মোবাইল নম্বর লিখুন।", phoneRef.current);
    } else if (!isValidBdPhone(trimmedPhone)) {
      setErr(
        "phone",
        "অনুগ্রহ করে সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।",
        phoneRef.current,
      );
    }
    if (trimmedEmail && (trimmedEmail.length > 160 || !isValidEmail(trimmedEmail))) {
      setErr(
        "email",
        "অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@example.com)।",
        emailRef.current,
      );
    }
    if (!selectedDivision) {
      setErr("division", "অনুগ্রহ করে বিভাগ নির্বাচন করুন।", divisionBtnRef.current);
    }
    if (!selectedDistrict) {
      setErr("district", "অনুগ্রহ করে জেলা নির্বাচন করুন।", districtBtnRef.current);
    }
    if (!selectedUpazila) {
      setErr("upazila", "অনুগ্রহ করে থানা / উপজেলা নির্বাচন করুন।", upazilaBtnRef.current);
    }
    if (unions.length > 0 && !selectedUnion) {
      setErr("union", "অনুগ্রহ করে ইউনিয়ন / এলাকা নির্বাচন করুন।", unionBtnRef.current);
    }
    const composedAddress = [
      trimmedAddress,
      selectedUnion?.bn,
      selectedUpazila?.bn,
      selectedDistrict?.bn,
      selectedDivision ? `${selectedDivision.bn} বিভাগ` : undefined,
    ]
      .filter(Boolean)
      .join(", ");
    if (!trimmedAddress) {
      setErr("address", "অনুগ্রহ করে বিস্তারিত ঠিকানা লিখুন।", addressRef.current);
    } else if (composedAddress.length > 500) {
      setErr(
        "address",
        "বিস্তারিত ঠিকানা ও এলাকা মিলিয়ে সর্বোচ্চ ৫০০ অক্ষরের মধ্যে হতে হবে।",
        addressRef.current,
      );
    }
    const trimmedNote = note.trim();
    if (trimmedNote.length > 500) {
      setErr("note", "অতিরিক্ত নির্দেশনা সর্বোচ্চ ৫০০ অক্ষরের মধ্যে হতে হবে।", noteRef.current);
    }
    if (paymentMethod !== "cod") {
      if (!trimmedPaymentNumber) {
        setErr(
          "paymentNumber",
          "অনুগ্রহ করে পেমেন্ট নম্বর লিখুন।",
          paymentNumberRef.current,
        );
      } else if (paymentMethod === "card") {
        if (trimmedPaymentNumber.length < 4 || trimmedPaymentNumber.length > 64) {
          setErr(
            "paymentNumber",
            "কার্ডের কমপক্ষে শেষ ৪টি সংখ্যা বা রেফারেন্স (সর্বোচ্চ ৬৪ অক্ষর) লিখুন।",
            paymentNumberRef.current,
          );
        }
      } else if (!isValidBdPhone(trimmedPaymentNumber)) {
        setErr(
          "paymentNumber",
          "সঠিক ১১ সংখ্যার বিকাশ/নগদ নম্বর লিখুন (যেমন: 017XXXXXXXX)।",
          paymentNumberRef.current,
        );
      }

      if (!trimmedPaymentTrxId) {
        setErr(
          "paymentTrxId",
          "অনুগ্রহ করে ট্রানজেকশন আইডি (TrxID) লিখুন।",
          paymentTrxIdRef.current,
        );
      } else if (trimmedPaymentTrxId.length < 6 || trimmedPaymentTrxId.length > 64) {
        setErr(
          "paymentTrxId",
          "ট্রানজেকশন আইডি (TrxID) ৬ থেকে ৬৪ অক্ষরের মধ্যে হতে হবে।",
          paymentTrxIdRef.current,
        );
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError("অনুগ্রহ করে লাল চিহ্নিত বাধ্যতামূলক তথ্যগুলো সঠিকভাবে পূরণ করুন।");
      if (firstInvalidEl) {
        const prefersReduced =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        (firstInvalidEl as HTMLElement).focus();
        (firstInvalidEl as HTMLElement).scrollIntoView({
          behavior: prefersReduced ? "auto" : "smooth",
          block: "center",
        });
      }
      return;
    }

    setFieldErrors({});
    setError("");
    const fullAddress = composedAddress;

    setSubmitting(true);
    try {
      const order = await placeOrder({
        name: trimmedName,
        phone: normalizedPhone,
        email: trimmedEmail || undefined,
        address: fullAddress,
        division: selectedDivision!.bn,
        district: selectedDistrict!.bn,
        upazila: selectedUpazila!.bn,
        union: selectedUnion?.bn,
        area,
        paymentMethod,
        paymentNumber:
          paymentMethod !== "cod"
            ? paymentMethod === "card"
              ? trimmedPaymentNumber
              : normalizeBdPhone(trimmedPaymentNumber)
            : undefined,
        paymentTrxId: paymentMethod !== "cod" ? trimmedPaymentTrxId : undefined,
        note: trimmedNote || undefined,
      });
      setConfirmedOrder(order);
      toast.success(`অর্ডার ${order.id} সফলভাবে সম্পন্ন হয়েছে`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "অর্ডার সম্পন্ন করা যায়নি।";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-xl border border-[#19674D]/75 bg-mint-fine-grid p-8 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface text-forest">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="font-display text-2xl font-bold text-ink">
            আপনার অর্ডার সফলভাবে সম্পন্ন হয়েছে
          </h1>
          <h2 className="sr-only">অর্ডার নিশ্চিতকরণ সারসংক্ষেপ</h2>
          <p className="text-sm text-ink-muted">
            অর্ডার নম্বর: <span className="font-semibold text-forest">{confirmedOrder.id}</span>
          </p>
          <p className="text-sm text-ink-muted">
            মোট পরিশোধযোগ্য: <span className="font-semibold text-ink">{formatBDT(confirmedOrder.total)}</span>
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-4">
            <Button onClick={() => setInvoiceOrder(confirmedOrder)}>
              <FileText className="h-4 w-4" />
              <span>চালানপত্র দেখুন</span>
            </Button>
            <Link
              to="/account"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#19674D]/75 bg-mint-fine-grid px-5 text-sm font-medium text-ink hover:bg-surface transition-colors"
            >
              অর্ডার ইতিহাস দেখুন
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">চেকআউট</h1>
        <h2 className="sr-only">চেকআউট তথ্য</h2>
        <p className="mt-2 text-sm text-ink-muted">
          চেকআউট করার আগে অনুগ্রহ করে ব্যাগে অন্তত একটি পণ্য যোগ করুন।
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-6 text-sm font-bold text-[#0D3326] hover:bg-[#B0D8CA] transition-colors"
        >
          দোকানে যান
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#19674D]/30 pb-6">
        <h1 className="font-display text-3xl font-bold text-ink">চেকআউট</h1>
        <p className="mt-1 text-sm text-[#2A4D40]">
          ডেলিভারির ঠিকানা ও পেমেন্ট মাধ্যম নির্বাচন করুন
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form id="checkout-form" onSubmit={handleSubmit} noValidate className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid p-6 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-ink">ডেলিভারির তথ্য</h2>
              {addresses.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setAddress(addr.street);
                        clearFieldError("address");
                        setDivisionId(addr.divisionId || "");
                        setDistrictId(addr.districtId || "");
                        setUpazilaId(addr.upazilaId || "");
                        setUnionId(addr.unionId || "");
                        if (addr.divisionId) clearFieldError("division");
                        if (addr.districtId) clearFieldError("district");
                        if (addr.upazilaId) clearFieldError("upazila");
                        if (addr.unionId) clearFieldError("union");
                        toast.info(`"${addr.label}" ঠিকানা নির্বাচন করা হয়েছে`);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#19674D]/55 bg-mint-fine-grid-soft px-3.5 py-1 text-xs font-bold text-ink hover:bg-[#C1E1D6] transition-colors"
                    >
                      <Home className="h-3.5 w-3.5 text-[#19674D]" />
                      <span>{addr.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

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
                <label htmlFor="checkout-name" className="text-xs font-bold text-ink">
                  পূর্ণ নাম *
                </label>
                <Input
                  id="checkout-name"
                  ref={nameRef}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearFieldError("name");
                  }}
                  placeholder="আপনার নাম লিখুন"
                  aria-invalid={Boolean(fieldErrors.name) || undefined}
                  className={fieldErrors.name ? "border-red-600 focus:border-red-600" : ""}
                />
                {fieldErrors.name && (
                  <p className="text-xs font-semibold text-red-700">{fieldErrors.name}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <label htmlFor="checkout-phone" className="text-xs font-bold text-ink">
                  মোবাইল নম্বর *
                </label>
                <Input
                  id="checkout-phone"
                  ref={phoneRef}
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={handlePhoneChange}
                  placeholder="০১XXXXXXXXX"
                  aria-invalid={Boolean(fieldErrors.phone) || undefined}
                  className={fieldErrors.phone ? "border-red-600 focus:border-red-600" : ""}
                />
                {fieldErrors.phone && (
                  <p className="text-xs font-semibold text-red-700">{fieldErrors.phone}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-email" className="text-xs font-bold text-ink">
                ইমেইল (ঐচ্ছিক)
              </label>
              <Input
                id="checkout-email"
                ref={emailRef}
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError("email");
                }}
                placeholder="name@example.com"
                aria-invalid={Boolean(fieldErrors.email) || undefined}
                className={fieldErrors.email ? "border-red-600 focus:border-red-600" : ""}
              />
              {fieldErrors.email && (
                <p className="text-xs font-semibold text-red-700">{fieldErrors.email}</p>
              )}
            </div>

            {/* 4-Step Cascading Location Selector */}
            <fieldset className="space-y-3 pt-1">
              <legend className="block text-xs font-bold text-ink">
                ডেলিভারি এলাকা নির্বাচন করুন (বিভাগ → জেলা → থানা → ইউনিয়ন) *
              </legend>
              {geoError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
                >
                  <span>এলাকার তথ্য লোড করা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void loadGeo()}
                    className="min-h-[44px] border-red-400 bg-white text-red-800 hover:bg-red-100"
                  >
                    পুনরায় চেষ্টা করুন
                  </Button>
                </div>
              )}
              {geoLoading && !geo && !geoError && (
                <p className="text-xs font-medium text-[#2A4D40]">এলাকার তালিকা লোড হচ্ছে...</p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#2A4D40]">১. বিভাগ *</span>
                  <LocationSelect
                    label="বিভাগ"
                    value={divisionId}
                    placeholder="বিভাগ নির্বাচন করুন"
                    options={(geo?.divisions || []).map((d) => ({
                      value: d.id,
                      label: `${d.bn} বিভাগ`,
                    }))}
                    hasError={Boolean(fieldErrors.division)}
                    buttonRef={divisionBtnRef}
                    onChange={handleDivisionChange}
                  />
                  {fieldErrors.division && (
                    <p className="text-xs font-semibold text-red-700">{fieldErrors.division}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#2A4D40]">২. জেলা *</span>
                  <LocationSelect
                    label="জেলা"
                    value={districtId}
                    placeholder={divisionId ? "জেলা নির্বাচন করুন" : "আগে বিভাগ নির্বাচন করুন"}
                    options={districts.map((d) => ({ value: d.id, label: d.bn }))}
                    disabled={!divisionId}
                    hasError={Boolean(fieldErrors.district)}
                    buttonRef={districtBtnRef}
                    onChange={handleDistrictChange}
                  />
                  {fieldErrors.district && (
                    <p className="text-xs font-semibold text-red-700">{fieldErrors.district}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#2A4D40]">৩. থানা / উপজেলা *</span>
                  <LocationSelect
                    label="থানা বা উপজেলা"
                    value={upazilaId}
                    placeholder={
                      districtId ? "থানা / উপজেলা নির্বাচন করুন" : "আগে জেলা নির্বাচন করুন"
                    }
                    options={upazilas.map((u) => ({ value: u.id, label: u.bn }))}
                    disabled={!districtId}
                    hasError={Boolean(fieldErrors.upazila)}
                    buttonRef={upazilaBtnRef}
                    onChange={handleUpazilaChange}
                  />
                  {fieldErrors.upazila && (
                    <p className="text-xs font-semibold text-red-700">{fieldErrors.upazila}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#2A4D40]">
                    ৪. ইউনিয়ন / এলাকা {unions.length > 0 ? "*" : "(ঐচ্ছিক)"}
                  </span>
                  <LocationSelect
                    label="ইউনিয়ন"
                    value={unionId}
                    placeholder={
                      !upazilaId
                        ? "আগে থানা নির্বাচন করুন"
                        : unions.length === 0
                        ? "সিটি / পৌর এলাকা (নিচে লিখুন)"
                        : "ইউনিয়ন নির্বাচন করুন"
                    }
                    options={unions.map((un) => ({ value: un.id, label: un.bn }))}
                    disabled={!upazilaId || unions.length === 0}
                    hasError={Boolean(fieldErrors.union)}
                    buttonRef={unionBtnRef}
                    onChange={(val) => {
                      setUnionId(val);
                      clearFieldError("union");
                    }}
                  />
                  {fieldErrors.union && (
                    <p className="text-xs font-semibold text-red-700">{fieldErrors.union}</p>
                  )}
                </div>
              </div>

              {selectedDistrict && (
                <div className="inline-flex items-center gap-2 rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-3.5 py-1 text-xs font-bold text-[#0D3326]">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>
                    অটো ডেলিভারি চার্জ: {selectedDistrict.bn} (
                    {area === "dhaka" ? "ঢাকার ভেতরে" : "ঢাকার বাইরে"} —{" "}
                    {shipping === 0 ? "ফ্রি" : `${formatBDT(shipping)} টাকা`})
                  </span>
                </div>
              )}
            </fieldset>

            <div className="space-y-1.5">
              <label htmlFor="checkout-address" className="text-xs font-bold text-ink">
                বিস্তারিত ঠিকানা (গ্রাম / বাড়ি / রোড) *
              </label>
              <Input
                id="checkout-address"
                ref={addressRef}
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  clearFieldError("address");
                }}
                placeholder="যেমন: বাড়ি ১২, রোড ৪ বা বাজার সংলগ্ন"
                aria-invalid={Boolean(fieldErrors.address) || undefined}
                className={fieldErrors.address ? "border-red-600 focus:border-red-600" : ""}
              />
              {fieldErrors.address && (
                <p className="text-xs font-semibold text-red-700">{fieldErrors.address}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-note" className="text-xs font-bold text-ink">
                অতিরিক্ত নির্দেশনা (ঐচ্ছিক)
              </label>
              <Input
                id="checkout-note"
                ref={noteRef}
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  clearFieldError("note");
                }}
                placeholder="ডেলিভারি সংক্রান্ত কোনো নির্দেশনা থাকলে লিখুন"
                aria-invalid={Boolean(fieldErrors.note) || undefined}
                className={fieldErrors.note ? "border-red-600 focus:border-red-600" : ""}
              />
              {fieldErrors.note && (
                <p className="text-xs font-semibold text-red-700">{fieldErrors.note}</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid p-6 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-ink">পেমেন্ট মাধ্যম</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { id: "cod", label: "ক্যাশ অন ডেলিভারি" },
                { id: "bkash", label: "বিকাশ" },
                { id: "nagad", label: "নগদ" },
                { id: "card", label: "কার্ড" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    const nextMethod = m.id as OrderCustomer["paymentMethod"];
                    setPaymentMethod(nextMethod);
                    if (nextMethod === "cod") {
                      clearFieldError("paymentNumber");
                      clearFieldError("paymentTrxId");
                    }
                  }}
                  className={`min-h-[44px] rounded-lg px-3 py-2.5 text-xs font-bold transition-colors ${
                    paymentMethod === m.id
                      ? "border-2 border-black bg-[#073123] text-white ring-2 ring-black/20 shadow-[0_4px_14px_rgba(0,0,0,0.28)]"
                      : "border border-[#19674D]/75 bg-mint-fine-grid text-ink hover:bg-surface"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {paymentMethod !== "cod" && (
              <div className="rounded-xl border border-[#19674D]/55 bg-mint-fine-grid-soft p-4 space-y-3">
                <p className="text-xs font-medium leading-relaxed text-[#0D3326]">
                  {paymentMethod === "bkash" &&
                    `অনুগ্রহ করে আমাদের বিকাশ মার্চেন্ট নম্বর ${siteSettings.delivery.bkashNumber}-এ মোট মূল্য পেমেন্ট (Payment / Send Money) করে নিচে আপনার বিকাশ নম্বর ও ট্রানজেকশন আইডি (TrxID) লিখুন।`}
                  {paymentMethod === "nagad" &&
                    `অনুগ্রহ করে আমাদের নগদ নম্বর ${siteSettings.delivery.nagadNumber}-এ মোট মূল্য পেমেন্ট করে নিচে আপনার নগদ নম্বর ও ট্রানজেকশন আইডি (TrxID) লিখুন।`}
                  {paymentMethod === "card" &&
                    "অনুগ্রহ করে কার্ড পেমেন্ট সম্পন্ন করার পর ব্যবহৃত কার্ডের শেষ ৪ সংখ্যা বা পেমেন্ট রেফারেন্স নম্বর এবং ট্রানজেকশন আইডি (TrxID) নিচে লিখুন।"}
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="checkout-payment-number" className="text-xs font-bold text-ink">
                      পেমেন্ট নম্বর *
                    </label>
                    <Input
                      id="checkout-payment-number"
                      ref={paymentNumberRef}
                      value={paymentNumber}
                      onChange={(e) => {
                        setPaymentNumber(e.target.value);
                        clearFieldError("paymentNumber");
                      }}
                      placeholder={
                        paymentMethod === "card"
                          ? "কার্ডের শেষ ৪ সংখ্যা / রেফারেন্স"
                          : "যেমন: 017XXXXXXXX"
                      }
                      aria-invalid={Boolean(fieldErrors.paymentNumber) || undefined}
                      className={fieldErrors.paymentNumber ? "border-red-600 focus:border-red-600" : ""}
                    />
                    {fieldErrors.paymentNumber && (
                      <p className="text-xs font-semibold text-red-700">
                        {fieldErrors.paymentNumber}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="checkout-payment-trxid" className="text-xs font-bold text-ink">
                      ট্রানজেকশন আইডি (TrxID) *
                    </label>
                    <Input
                      id="checkout-payment-trxid"
                      ref={paymentTrxIdRef}
                      value={paymentTrxId}
                      onChange={(e) => {
                        setPaymentTrxId(e.target.value);
                        clearFieldError("paymentTrxId");
                      }}
                      placeholder="যেমন: 9A8B7C6D5E"
                      aria-invalid={Boolean(fieldErrors.paymentTrxId) || undefined}
                      className={fieldErrors.paymentTrxId ? "border-red-600 focus:border-red-600" : ""}
                    />
                    {fieldErrors.paymentTrxId && (
                      <p className="text-xs font-semibold text-red-700">
                        {fieldErrors.paymentTrxId}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </form>

        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid-soft p-6 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-ink">অর্ডার বিবরণ</h2>

            <ul className="divide-y divide-[#19674D]/25 text-sm">
              {cart.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                if (!product) return null;
                const price = getVariantPrice(product, item.variantLabel);
                return (
                  <li
                    key={`${item.productId}-${item.variantLabel}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div>
                      <p className="font-medium text-ink">{product.name}</p>
                      <p className="text-xs text-[#2A4D40]">
                        {item.variantLabel} × {toBengaliNumber(item.quantity)}
                      </p>
                    </div>
                    <span className="font-medium text-ink">
                      {formatBDT(price * item.quantity)}
                    </span>
                  </li>
                );
              })}
            </ul>

            {/* Coupon Apply / Remove in Checkout */}
            <div className="space-y-2 border-t border-[#19674D]/25 pt-3">
              <label htmlFor="checkout-coupon-input" className="block text-xs font-medium text-ink-muted">
                কুপন কোড (SHUDDHO10 / FREEDEL)
              </label>
              <div className="flex gap-2">
                <Input
                  id="checkout-coupon-input"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      void handleApplyCoupon();
                    }
                  }}
                  placeholder="কুপন লিখুন"
                  className="min-h-[44px] min-w-0 flex-1"
                />
                <Button
                  type="button"
                  size="default"
                  variant="outline"
                  disabled={couponLoading}
                  className="min-h-[44px] shrink-0"
                  onClick={handleApplyCoupon}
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
                <div className="flex items-center justify-between rounded-md border border-forest/20 bg-paper pl-3 pr-1 py-0.5 text-xs text-forest">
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
            </div>

            <div className="space-y-1.5 border-t border-[#19674D]/25 pt-3 text-sm">
              <div className="flex justify-between text-[#2A4D40]">
                <span>উপ-মোট</span>
                <span>{formatBDT(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-ochre">
                  <span>কুপন ছাড় ({appliedCoupon})</span>
                  <span>-{formatBDT(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#2A4D40]">
                <span>ডেলিভারি চার্জ</span>
                <span>{shipping === 0 ? "ফ্রি" : `${formatBDT(shipping)} টাকা`}</span>
              </div>
              <div className="flex justify-between border-t border-[#19674D]/25 pt-2.5 font-display text-base font-bold text-ink">
                <span>সর্বমোট</span>
                <span className="text-forest">{formatBDT(total)} টাকা</span>
              </div>
            </div>

            <Button type="submit" form="checkout-form" size="lg" className="w-full" disabled={submitting || couponLoading}>
              {submitting ? "প্রক্রিয়াকরণ হচ্ছে..." : "অর্ডার নিশ্চিত করুন"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
