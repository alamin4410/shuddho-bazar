import { Link } from "react-router-dom";
import { Mail, MapPin, Phone, Sprout } from "lucide-react";
import { useStore } from "@/context/StoreContext";

const FOOTER_LINK_CLASS =
  "inline-flex min-h-[44px] items-center rounded-full border border-transparent px-3 py-1 -ml-3 text-sm font-medium text-[#D8EFE7]/90 transition-colors hover:border-[#3FA882] hover:bg-[#134E3A] hover:text-white hover:font-semibold";

export function Footer() {
  const { siteSettings } = useStore();
  const { brand } = siteSettings;
  return (
    <footer className="border-t-2 border-[#1E6D52] bg-[#07261C] text-[#D8EFE7] no-print">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link to="/" className="inline-flex min-h-[44px] items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E2F1EC] text-[#07261C]">
                <Sprout className="h-4 w-4" />
              </span>
              <span className="font-display text-lg font-bold text-white">{brand.name}</span>
            </Link>
            <p className="text-sm font-medium leading-relaxed text-[#CFE8DF]/85">
              {brand.tagline}
            </p>
          </div>

          <div>
            <h3 className="mb-3 font-display text-sm font-bold text-[#9EE0C7]">শপ</h3>
            <ul className="space-y-1.5">
              <li>
                <Link to="/shop" className={FOOTER_LINK_CLASS}>
                  সকল পণ্য
                </Link>
              </li>
              <li>
                <Link to="/shop?category=ghee" className={FOOTER_LINK_CLASS}>
                  খাঁটি গাওয়া ঘি
                </Link>
              </li>
              <li>
                <Link to="/shop?category=honey" className={FOOTER_LINK_CLASS}>
                  প্রাকৃতিক মধু
                </Link>
              </li>
              <li>
                <Link to="/shop?on_sale=true" className={FOOTER_LINK_CLASS}>
                  বিশেষ ছাড়
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 font-display text-sm font-bold text-[#9EE0C7]">সহায়তা</h3>
            <ul className="space-y-1.5">
              <li>
                <Link to="/account" className={FOOTER_LINK_CLASS}>
                  অর্ডার ট্র্যাকিং
                </Link>
              </li>
              <li>
                <Link to="/cart" className={FOOTER_LINK_CLASS}>
                  আমার কার্ট
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className={FOOTER_LINK_CLASS}>
                  পছন্দের তালিকা
                </Link>
              </li>
              <li>
                <Link to="/contact" className={FOOTER_LINK_CLASS}>
                  যোগাযোগ করুন
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 font-display text-sm font-bold text-[#9EE0C7]">যোগাযোগ</h3>
            <ul className="space-y-2.5 text-sm font-medium text-[#D8EFE7]/90">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9EE0C7]" />
                <span>{brand.address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-[#9EE0C7]" />
                <span>{brand.phone}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-[#9EE0C7]" />
                <span>{brand.email}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#1E6D52]/65 pt-6 text-xs font-semibold text-[#CFE8DF]/80 sm:flex-row sm:items-center">
          <p>{brand.copyright}</p>
          <div className="flex items-center gap-2">
            <Link
              to="/about"
              className="inline-flex min-h-[44px] items-center rounded-full border border-transparent px-3 py-1 transition-colors hover:border-[#3FA882] hover:bg-[#134E3A] hover:text-white"
            >
              আমাদের কথা
            </Link>
            <Link
              to="/contact"
              className="inline-flex min-h-[44px] items-center rounded-full border border-transparent px-3 py-1 transition-colors hover:border-[#3FA882] hover:bg-[#134E3A] hover:text-white"
            >
              সাপোর্ট
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
