import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ChevronDown, FileText, Home, MapPin } from "lucide-react";
import { toast } from "sonner";
import { PRODUCTS } from "@/data/products";
import { getVariantPrice, type Order, type OrderCustomer, useStore } from "@/context/StoreContext";
import { formatBDT, toBengaliNumber } from "@/lib/utils";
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
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-invalid={hasError || undefined}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-10 w-full items-center justify-between rounded-xl border bg-mint-fine-grid-soft pl-3.5 pr-2 text-left text-sm font-semibold text-[#0D3326] transition-colors hover:border-[#0D4A36] hover:bg-[#E7F4EF] focus:border-[#072B1F] focus:outline-none focus:ring-2 focus:ring-[#19674D]/25 disabled:cursor-not-allowed disabled:opacity-60 ${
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
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-[#19674D]/80 bg-[#EDF7F3] p-1 shadow-lg"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[#073123] text-white"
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
    cart,
    subtotal,
    discount,
    appliedCoupon,
    addresses,
    getShippingFee,
    placeOrder,
    setInvoiceOrder,
  } = useStore();

  const [geo, setGeo] = useState<GeoDataset | null>(null);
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

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  useEffect(() => {
    fetch("/data/bd-locations.json")
      .then((res) => res.json())
      .then((data: GeoDataset) => setGeo(data))
      .catch(() => {});
  }, []);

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
    const digitsOnly = e.target.value.replace(/[^\d০-৯]/g, "").slice(0, 11);
    setPhone(digitsOnly);
    clearFieldError("phone");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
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
    }
    if (!trimmedPhone) {
      setErr("phone", "অনুগ্রহ করে মোবাইল নম্বর লিখুন।", phoneRef.current);
    } else if (trimmedPhone.length < 11) {
      setErr(
        "phone",
        "অনুগ্রহ করে ১১ সংখ্যার সঠিক মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।",
        phoneRef.current,
      );
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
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
    if (!trimmedAddress) {
      setErr("address", "অনুগ্রহ করে বিস্তারিত ঠিকানা লিখুন।", addressRef.current);
    }
    if (paymentMethod !== "cod") {
      if (!trimmedPaymentNumber) {
        setErr(
          "paymentNumber",
          "অনুগ্রহ করে পেমেন্ট নম্বর লিখুন।",
          paymentNumberRef.current,
        );
      }
      if (!trimmedPaymentTrxId) {
        setErr(
          "paymentTrxId",
          "অনুগ্রহ করে ট্রানজেকশন আইডি (TrxID) লিখুন।",
          paymentTrxIdRef.current,
        );
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError("অনুগ্রহ করে লাল চিহ্নিত বাধ্যতামূলক তথ্যগুলো সঠিকভাবে পূরণ করুন।");
      if (firstInvalidEl) {
        (firstInvalidEl as HTMLElement).focus();
        (firstInvalidEl as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    setFieldErrors({});
    setError("");
    const fullAddress = [
      trimmedAddress,
      selectedUnion?.bn,
      selectedUpazila!.bn,
      selectedDistrict!.bn,
      `${selectedDivision!.bn} বিভাগ`,
    ]
      .filter(Boolean)
      .join(", ");

    const order = placeOrder({
      name: trimmedName,
      phone: trimmedPhone,
      email: trimmedEmail || undefined,
      address: fullAddress,
      division: selectedDivision!.bn,
      district: selectedDistrict!.bn,
      upazila: selectedUpazila!.bn,
      union: selectedUnion?.bn,
      area,
      paymentMethod,
      paymentNumber: paymentMethod !== "cod" ? trimmedPaymentNumber : undefined,
      paymentTrxId: paymentMethod !== "cod" ? trimmedPaymentTrxId : undefined,
      note: note.trim() || undefined,
    });
    setConfirmedOrder(order);
    toast.success(`অর্ডার ${order.id} সফলভাবে সম্পন্ন হয়েছে`);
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
              className="inline-flex h-10 items-center justify-center rounded-md border border-[#19674D]/75 bg-mint-fine-grid px-5 text-sm font-medium text-ink hover:bg-surface transition-colors"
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
        <p className="mt-2 text-sm text-ink-muted">
          চেকআউট করার আগে অনুগ্রহ করে ব্যাগে অন্তত একটি পণ্য যোগ করুন।
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-full border border-[#19674D]/75 bg-[#C1E1D6] px-6 text-sm font-bold text-[#0D3326] hover:bg-[#B0D8CA] transition-colors"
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

      <form onSubmit={handleSubmit} noValidate className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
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
                        if (addr.divisionId) {
                          setDivisionId(addr.divisionId);
                          clearFieldError("division");
                        }
                        if (addr.districtId) {
                          setDistrictId(addr.districtId);
                          clearFieldError("district");
                        }
                        if (addr.upazilaId) {
                          setUpazilaId(addr.upazilaId);
                          clearFieldError("upazila");
                        }
                        if (addr.unionId) {
                          setUnionId(addr.unionId);
                          clearFieldError("union");
                        }
                        toast.info(`"${addr.label}" ঠিকানা নির্বাচন করা হয়েছে`);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#19674D]/55 bg-mint-fine-grid-soft px-2.5 py-1 text-[11px] font-bold text-ink hover:bg-[#C1E1D6] transition-colors"
                    >
                      <Home className="h-3 w-3 text-[#19674D]" />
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
                  maxLength={11}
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
            <div className="space-y-3 pt-1">
              <label className="block text-xs font-bold text-ink">
                ডেলিভারি এলাকা নির্বাচন করুন (বিভাগ → জেলা → থানা → ইউনিয়ন) *
              </label>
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
                    {area === "dhaka" ? "ঢাকার ভেতরে — ৳৬০ টাকা" : "ঢাকার বাইরে — ৳১২০ টাকা"})
                  </span>
                </div>
              )}
            </div>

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
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ডেলিভারি সংক্রান্ত কোনো নির্দেশনা থাকলে লিখুন"
              />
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
                  className={`rounded-lg px-3 py-2.5 text-xs font-bold transition-colors ${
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
                    "অনুগ্রহ করে আমাদের বিকাশ মার্চেন্ট নম্বর ০১৭১১-০০০০০০-এ মোট মূল্য পেমেন্ট (Payment / Send Money) করে নিচে আপনার বিকাশ নম্বর ও ট্রানজেকশন আইডি (TrxID) লিখুন।"}
                  {paymentMethod === "nagad" &&
                    "অনুগ্রহ করে আমাদের নগদ নম্বর ০১৭১১-০০০০০০-এ মোট মূল্য পেমেন্ট করে নিচে আপনার নগদ নম্বর ও ট্রানজেকশন আইডি (TrxID) লিখুন।"}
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
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid-soft p-6 space-y-4 shadow-sm">
            <h2 className="font-display text-lg font-bold text-ink">অর্ডার বিবরণ</h2>

            <ul className="divide-y divide-[#19674D]/25 text-sm">
              {cart.map((item) => {
                const product = PRODUCTS.find((p) => p.id === item.productId);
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

            <Button type="submit" size="lg" className="w-full">
              অর্ডার নিশ্চিত করুন
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
