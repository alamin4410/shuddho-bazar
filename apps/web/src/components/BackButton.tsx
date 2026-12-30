import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

export function BackButton({ fallbackTo = "/" }: { fallbackTo?: string }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  if (pathname === "/") return null;

  const handleBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === "number" && idx > 0) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-5 sm:px-6 lg:px-8 no-print">
      <button
        type="button"
        onClick={handleBack}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-black bg-[#073123] px-5 text-sm font-bold text-white ring-2 ring-black/20 shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors hover:bg-[#135D44]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>আগের পেজে ফিরুন</span>
      </button>
    </div>
  );
}
