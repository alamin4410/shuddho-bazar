import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PRODUCTS } from "@/data/products";
import { formatBDT } from "@/lib/utils";

const HERO_PRODUCT_IDS = [1058, 38, 62, 106, 1271, 132];

export function HeroCarousel() {
  const slides = HERO_PRODUCT_IDS.map((id) => PRODUCTS.find((p) => p.id === id)).filter(
    (p): p is NonNullable<typeof p> => Boolean(p)
  );

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, [
    Autoplay({ delay: 3800, stopOnInteraction: false }),
  ]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  return (
    <div className="relative h-full w-full overflow-hidden lg:[clip-path:polygon(13%_0,100%_0,100%_100%,0_100%)]">
      <div ref={emblaRef} className="h-full w-full overflow-hidden">
        <div className="flex h-full">
          <div className="relative h-full min-w-0 flex-[0_0_100%]">
            <img
              src="/images/hero-honey-ghee.webp"
              alt="প্রাকৃতিক খাঁটি গাওয়া ঘি ও মধু"
              className="h-full w-full object-cover object-center"
            />
          </div>
          {slides.map((product) => (
            <div
              key={product.id}
              className="relative flex h-full min-w-0 flex-[0_0_100%] items-center justify-center bg-[#F4F0E6]"
            >
              {product.thumbnail && product.thumbnail.trim() !== "" && (
                <img
                  src={product.thumbnail}
                  alt={product.name}
                  className="h-full w-full object-cover object-center"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

              <Link
                to={`/product/${product.id}`}
                className="absolute bottom-4 left-6 right-16 z-10 flex items-center justify-between gap-3 rounded-xl border border-white/25 bg-black/45 px-4 py-2.5 text-white backdrop-blur-sm hover:bg-black/60 sm:left-14 lg:left-20 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-white/80">
                    {product.categories[0]}
                  </p>
                  <p className="truncate pt-0.5 font-display text-sm font-bold leading-relaxed sm:text-base">
                    {product.name}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-white px-3 py-1 font-display text-xs font-bold text-forest sm:text-sm">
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
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm hover:bg-white transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="পরবর্তী পণ্য"
          onClick={() => emblaApi?.scrollNext()}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm hover:bg-white transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Dots */}
      <div className="absolute right-4 top-4 z-10 flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1.5 backdrop-blur-sm">
        {Array.from({ length: slides.length + 1 }, (_, idx) => (
          <button
            key={idx}
            type="button"
            aria-label={`স্লাইড ${idx + 1}`}
            onClick={() => emblaApi?.scrollTo(idx)}
            className={`h-1.5 rounded-full transition-all ${
              selectedIndex === idx ? "w-5 bg-white" : "w-1.5 bg-white/55"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
