import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatBDT } from "@/lib/utils";

export function HeroCarousel() {
  const { products, siteSettings } = useStore();
  const heroIds = siteSettings.hero.productIds?.length ? siteSettings.hero.productIds : [1058, 38, 106, 1271, 132, 140];
  const slides = heroIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const bannerImage = String(siteSettings.hero.bannerImage || "").trim();
  const hasBannerSlide = bannerImage.length > 0 || slides.length === 0;
  const totalDots = slides.length + (hasBannerSlide ? 1 : 0);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, duration: prefersReducedMotion ? 0 : 25 },
    prefersReducedMotion ? [] : [Autoplay({ delay: 3800, stopOnInteraction: false })],
  );
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;
    const autoplayPlugin = emblaApi.plugins()?.autoplay as { stop?: () => void } | undefined;
    if (prefersReducedMotion && autoplayPlugin?.stop) {
      autoplayPlugin.stop();
    }
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi, prefersReducedMotion]);

  return (
    <div className="relative h-full w-full overflow-hidden lg:[clip-path:polygon(13%_0,100%_0,100%_100%,0_100%)]">
      <div ref={emblaRef} className="h-full w-full overflow-hidden">
        <div className="flex h-full">
          {hasBannerSlide && (
            <div className="relative h-full min-w-0 flex-[0_0_100%]">
              <img
                src={bannerImage || "/images/hd/shuddho-ghee.jpg"}
                alt="প্রাকৃতিক খাঁটি গাওয়া ঘি ও মধু"
                className="h-full w-full object-cover object-center"
              />
            </div>
          )}
          {slides.map((product, idx) => (
            <div
              key={product.id}
              className="relative flex h-full min-w-0 flex-[0_0_100%] items-center justify-center bg-[#F4F0E6]"
            >
              {product.thumbnail && product.thumbnail.trim() !== "" && (
                <img
                  src={product.thumbnail}
                  alt={product.name}
                  decoding="async"
                  fetchPriority={idx === 0 ? "high" : "auto"}
                  className="h-full w-full object-cover object-center"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent" />

              <Link
                to={`/product/${product.id}`}
                className="absolute bottom-3 left-3 z-10 inline-flex w-fit max-w-[calc(100%-7.75rem)] items-center gap-2.5 rounded-full border border-[#19674D]/25 bg-white/90 px-3.5 py-1.5 text-[#0D3326] shadow-sm backdrop-blur-sm hover:bg-white sm:bottom-4 sm:left-14 sm:max-w-[380px] lg:left-20 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold leading-tight text-[#19674D]">
                    {product.categories[0]}
                  </p>
                  <p className="truncate font-display text-xs font-bold leading-snug sm:text-sm">
                    {product.name}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#0D3B2C] px-2.5 py-0.5 font-display text-xs font-bold text-white sm:text-sm">
                  {formatBDT(product.price)}
                </span>
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1.5">
        <button
          type="button"
          aria-label="পূর্ববর্তী পণ্য"
          onClick={() => emblaApi?.scrollPrev()}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/90 text-ink shadow-sm hover:bg-white transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="পরবর্তী পণ্য"
          onClick={() => emblaApi?.scrollNext()}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/90 text-ink shadow-sm hover:bg-white transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Dots */}
      <div className="absolute right-1.5 top-1 z-10 flex max-w-[180px] flex-wrap items-center justify-end min-[350px]:max-w-none min-[350px]:flex-nowrap sm:right-3 sm:top-2">
        {Array.from({ length: totalDots }, (_, idx) => (
          <button
            key={idx}
            type="button"
            aria-label={`স্লাইড ${idx + 1}`}
            onClick={() => emblaApi?.scrollTo(idx)}
            className="flex min-h-[44px] min-w-[36px] items-center justify-center sm:min-w-[40px]"
          >
            <span
              className={`h-2 rounded-full shadow-sm transition-all ${
                selectedIndex === idx
                  ? "w-6 bg-[#0D3B2C] ring-2 ring-white/90"
                  : "w-2 bg-white/85 ring-1 ring-[#0D3326]/45"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
