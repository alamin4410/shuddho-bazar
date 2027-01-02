import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { StoreProvider } from "@/context/StoreContext";
import { Header } from "@/components/Header";
import { BackButton } from "@/components/BackButton";
import { Footer } from "@/components/Footer";
import { CartSheet } from "@/components/CartSheet";
import { QuickViewDialog } from "@/components/QuickViewDialog";
import { HomePage } from "@/pages/HomePage";
import { ShopPage } from "@/pages/ShopPage";
import { ProductDetailPage } from "@/pages/ProductDetailPage";

const WishlistPage = lazy(() => import("@/pages/WishlistPage").then((m) => ({ default: m.WishlistPage })));
const CartPage = lazy(() => import("@/pages/CartPage").then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import("@/pages/CheckoutPage").then((m) => ({ default: m.CheckoutPage })));
const AccountPage = lazy(() => import("@/pages/AccountPage").then((m) => ({ default: m.AccountPage })));
const AboutPage = lazy(() => import("@/pages/AboutPage").then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import("@/pages/ContactPage").then((m) => ({ default: m.ContactPage })));
const AdminPage = lazy(() => import("@/pages/admin/AdminPage").then((m) => ({ default: m.AdminPage })));
const InvoiceDialog = lazy(() => import("@/components/InvoiceDialog").then((m) => ({ default: m.InvoiceDialog })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="rounded-2xl border border-[#19674D]/75 bg-mint-fine-grid p-8 shadow-sm space-y-4">
        <p className="font-display text-5xl font-bold text-[#19674D]">৪০৪</p>
        <h1 className="font-display text-2xl font-bold text-ink">
          পেজটি খুঁজে পাওয়া যায়নি
        </h1>
        <h2 className="sr-only">বিকল্প লিংকসমূহ</h2>
        <p className="text-sm text-[#2A4D40]">
          আপনি যে ঠিকানায় যেতে চাচ্ছেন সেটি পরিবর্তন হয়েছে অথবা পাওয়া যায়নি।
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#0D3326] px-6 text-sm font-bold text-white hover:bg-[#19674D] transition-colors"
          >
            হোমে ফিরুন
          </Link>
          <Link
            to="/shop"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#19674D]/75 bg-mint-fine-grid-soft px-6 text-sm font-bold text-ink hover:bg-[#C1E1D6] transition-colors"
          >
            সকল পণ্য দেখুন
          </Link>
        </div>
      </div>
    </div>
  );
}

function PageLoader() {
  return (
    <div className="mx-auto flex min-h-[40vh] max-w-7xl items-center justify-center px-4 text-sm font-semibold text-[#19674D]">
      লোড হচ্ছে...
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");

  if (isAdminRoute) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/*" element={<AdminPage />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <div className="flex min-h-screen flex-col text-ink">
      <Header />
      <main className="flex-1">
        <BackButton />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/product/:id" element={<ProductDetailPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <CartSheet />
      <QuickViewDialog />
      <Suspense fallback={null}>
        <InvoiceDialog />
      </Suspense>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <StoreProvider>
          <ScrollToTop />
          <AppShell />
          <Toaster position="bottom-right" richColors />
        </StoreProvider>
      </MotionConfig>
    </BrowserRouter>
  );
}
