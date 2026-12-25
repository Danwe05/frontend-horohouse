"use client"

import { useState, useEffect, useCallback, useRef } from "react";
import { X, ChevronLeft, ChevronRight, Grid3x3, Play, Share2, Heart } from '@/components/icons';
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ArtIcon } from '@/components/brand/ArtIcon';
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { sized } from '@/lib/img';

const TourViewer = dynamic(() => import("./TourViewer"), {
  ssr: false,
  loading: () => null,
});

const TEXT = {
  en: { all: "Show all photos", photo: "Photo", back: "Back", share: "Share", save: "Save", saved: "Saved", tour: "360° tour", video: "Video tour", close: "Close", prev: "Previous photo", next: "Next photo", none: "No photos yet" },
  fr: { all: "Afficher toutes les photos", photo: "Photo", back: "Retour", share: "Partager", save: "Enregistrer", saved: "Enregistré", tour: "Visite 360°", video: "Visite vidéo", close: "Fermer", prev: "Photo précédente", next: "Photo suivante", none: "Pas encore de photos" },
};

interface PropertyGalleryProps {
  property: {
    images: Array<{ url: string; publicId: string; caption?: string; isMain?: boolean }>;
    title: string;
    _id: string;
    tourType?: string;
    virtualTourUrl?: string;
    videoUrl?: string;
    tourThumbnail?: string;
  };
  /** Called when the user clicks Share (from parent – desktop handled by parent, mobile handled here) */
  onShare?: () => void;
  /** Called when the user clicks Save */
  onSave?: () => void;
  /** Current saved state */
  saved?: boolean;
}

const PropertyGallery = ({ property, onShare, onSave, saved = false }: PropertyGalleryProps) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const { language } = useLanguage();
  const T = language === "fr" ? TEXT.fr : TEXT.en;
  const router = useRouter();

  // Photos that no longer exist are left out, as if they were never there
  const [lost, setLost] = useState<string[]>([]);
  const drop = (url: string) => { setLost((l) => (l.includes(url) ? l : [...l, url])); setActiveImage(0); };
  const watch = (url: string) => ({
    onError: () => drop(url),
    // It may have failed before the page was ready to hear about it
    ref: (el: HTMLImageElement | null) => { if (el?.complete && el.naturalWidth === 0 && el.currentSrc) drop(url); },
  });
  const images = [...(property.images ?? [])].filter((i) => i.url && !lost.includes(i.url)).sort((a, b) => (b.isMain ? 1 : 0) - (a.isMain ? 1 : 0));

  const imageUrls = images.map((img) => img.url);

  const effectiveTourType = (() => {
    const tour = property.tourType;
    if (tour && tour !== "none") return tour;
    if (property.videoUrl) return "youtube";
    return "none";
  })();

  const hasTour = effectiveTourType !== "none";

  const openLightbox = useCallback((index: number) => {
    setActiveImage(index);
    setImgLoaded(false);
    setLightboxOpen(true);
  }, []);

  const closeLightbox = useCallback(() => setLightboxOpen(false), []);

  const nextImage = useCallback((e?: React.MouseEvent | React.TouchEvent) => {
    e?.stopPropagation();
    setImgLoaded(false);
    setActiveImage((prev) => (prev + 1) % imageUrls.length);
  }, [imageUrls.length]);

  const previousImage = useCallback((e?: React.MouseEvent | React.TouchEvent) => {
    e?.stopPropagation();
    setImgLoaded(false);
    setActiveImage((prev) => (prev - 1 + imageUrls.length) % imageUrls.length);
  }, [imageUrls.length]);

  // Keyboard navigation
  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") nextImage();
      if (e.key === "ArrowLeft") previousImage();
      if (e.key === "Escape") closeLightbox();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxOpen, nextImage, previousImage, closeLightbox]);

  // Scroll active thumbnail into view
  useEffect(() => {
    if (!lightboxOpen || !thumbsRef.current) return;
    const activeThumb = thumbsRef.current.children[activeImage] as HTMLElement;
    activeThumb?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [activeImage, lightboxOpen]);

  // Touch swipe
  const minSwipeDistance = 50;
  const onTouchStart = (e: React.TouchEvent) => { setTouchEnd(null); setTouchStart(e.targetTouches[0].clientX); };
  const onTouchMove = (e: React.TouchEvent) => setTouchEnd(e.targetTouches[0].clientX);
  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    if (Math.abs(distance) >= minSwipeDistance) distance > 0 ? nextImage() : previousImage();
  };

  const gridImages = imageUrls.slice(0, 5);
  const remainingCount = imageUrls.length - 5;

  // ─── Grid layout config ───────────────────────────────────────────────────
  const gridConfig = (() => {
    const n = gridImages.length;
    if (n === 1) return { cols: "grid-cols-1", rows: "grid-rows-1", heroSpan: "" };
    if (n === 2) return { cols: "grid-cols-2", rows: "grid-rows-1", heroSpan: "" };
    if (n === 3) return { cols: "grid-cols-[2fr_1fr]", rows: "grid-rows-2", heroSpan: "row-span-2" };
    if (n === 4) return { cols: "grid-cols-[2fr_1fr]", rows: "grid-rows-3", heroSpan: "row-span-3" };
    return { cols: "grid-cols-[2fr_1fr_1fr]", rows: "grid-rows-2", heroSpan: "row-span-2" };
  })();

  const floating = "flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-ink shadow-[0_2px_8px_rgba(0,0,0,0.16)]";
  if (!images.length) {
    return (
      <div className="relative flex h-[340px] flex-col items-center justify-center bg-surface-alt md:h-[420px] md:rounded-[28px]">
        <button type="button" onClick={() => router.back()} aria-label={T.back} className={cn(floating, "absolute left-4 top-4 md:hidden")}><ChevronLeft className="h-5 w-5" /></button>
        <ArtIcon name="house" size={140} />
        <p className="mt-3 text-[15px] text-ink-muted">{T.none}</p>
      </div>
    );
  }

  return (
    <>
      {/* ═══════════════════════════════════════════
          DESKTOP GRID
      ═══════════════════════════════════════════ */}
      <div className="hidden md:block relative">
        <div className={cn("grid gap-2 rounded-[28px] overflow-hidden h-[480px]", gridConfig.cols, gridConfig.rows)}>

          {/* Hero image */}
          <div
            className={cn("relative cursor-pointer overflow-hidden group bg-neutral-100", gridConfig.heroSpan)}
            onClick={() => openLightbox(0)}
          >
            <img fetchPriority="high" {...watch(imageUrls[0])} key={imageUrls[0]}
              src={sized(imageUrls[0], 1400)}
              alt={images[0].caption || property.title}
              className="w-full h-full object-cover transition-[transform,filter] duration-300 ease-out group-hover:brightness-90"
            />
          </div>

          {/* Side images */}
          {gridImages.slice(1).map((url, idx) => {
            const globalIdx = idx + 1;
            const isLast = globalIdx === gridImages.length - 1 && remainingCount > 0;
            return (
              <div
                key={url}
                className="relative cursor-pointer overflow-hidden group bg-neutral-100"
                onClick={() => openLightbox(globalIdx)}
              >
                <img loading="lazy" decoding="async" {...watch(url)}
                  src={sized(url, 800)}
                  alt={images[globalIdx]?.caption || `${property.title} — photo ${globalIdx + 1}`}
                  className="w-full h-full object-cover transition-[transform,filter] duration-300 ease-out group-hover:brightness-90"
                />
                {isLast && remainingCount > 0 && (
                  <div className="absolute inset-0 bg-black/20 flex items-end justify-end p-3" />
                )}
              </div>
            );
          })}
        </div>

        {/* ── Bottom-right action buttons ── */}
        <div className="absolute bottom-4 right-4 flex items-center gap-2 z-10">
          {hasTour && (
            <button
              onClick={() => setTourOpen(true)}
              className="flex items-center gap-1.5 bg-white text-ink text-[14px] font-semibold px-4 py-2.5 rounded-full hover:bg-surface-alt active:scale-[0.98] transition-all duration-150 shadow-sm"
            >
              <Play className="w-[13px] h-[13px] fill-ink stroke-0 flex-shrink-0" />
              {effectiveTourType === "kuula" ? T.tour : T.video}
            </button>
          )}
          <button
            onClick={() => openLightbox(0)}
            className="flex items-center gap-1.5 bg-white text-ink text-[14px] font-semibold px-4 py-2.5 rounded-full hover:bg-surface-alt active:scale-[0.98] transition-all duration-150 shadow-sm"
          >
            <Grid3x3 className="w-[13px] h-[13px] stroke-[2.4] flex-shrink-0" />
            {T.all}
          </button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════
          MOBILE — Airbnb-style swipeable strip
      ═══════════════════════════════════════════ */}
      <div className="md:hidden relative">
        <div
          className="relative h-[92vw] max-h-[440px] overflow-hidden bg-surface-alt"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onClick={() => openLightbox(activeImage)}
        >
          {/* Images */}
          {imageUrls.map((url, idx) => (
            <img loading={idx === 0 ? "eager" : "lazy"} decoding="async"
              key={url} {...watch(url)}
              src={sized(url, 1000)}
              alt={images[idx]?.caption || `${property.title} — photo ${idx + 1}`}
              className={cn(
                "absolute inset-0 w-full h-full object-cover transition-opacity duration-300",
                idx === activeImage ? "opacity-100" : "opacity-0 pointer-events-none"
              )}
            />
          ))}

          {/* Gradient overlay bottom */}
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/30 to-transparent pointer-events-none" />

          {imageUrls.length > 1 && (
            <div className="absolute bottom-11 right-4 z-10 rounded-full bg-ink/75 px-3 py-1.5 text-[13px] font-semibold text-white">
              {activeImage + 1} / {imageUrls.length}
            </div>
          )}

          <button type="button" onClick={(e) => { e.stopPropagation(); router.back(); }} aria-label={T.back} className={cn(floating, "absolute left-4 top-4 z-10")}>
            <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
          </button>

          {/* Mobile share/save */}
          <div className="absolute right-4 top-4 z-10 flex gap-2.5">
            <button
              onClick={(e) => { e.stopPropagation(); onShare?.(); }}
              className={floating}
              aria-label={T.share}
            >
              <Share2 className="w-[18px] h-[18px] stroke-2 text-ink" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onSave?.(); }}
              className={floating}
              aria-label={T.save}
            >
              <Heart className={cn("w-[18px] h-[18px] stroke-2 transition-colors", saved ? "fill-[#E51D53] text-[#E51D53]" : "text-ink")} />
            </button>
          </div>

          {/* Tour button */}
          {hasTour && (
            <button
              onClick={(e) => { e.stopPropagation(); setTourOpen(true); }}
              className="absolute bottom-11 left-4 z-10 flex items-center gap-1.5 bg-white text-ink text-[13px] font-semibold leading-none px-3.5 py-2.5 rounded-full shadow-sm"
            >
              <Play className="w-3 h-3 fill-ink stroke-0" />
              {effectiveTourType === "kuula" ? "360°" : "Video"}
            </button>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════
          TOUR VIEWER MODAL
      ═══════════════════════════════════════════ */}
      {tourOpen && (
        <TourViewer
          tourType={effectiveTourType as any}
          virtualTourUrl={property.virtualTourUrl ?? property.videoUrl}
          images={images.map((img) => ({ url: img.url, caption: img.caption }))}
          propertyId={property._id}
          onClose={() => setTourOpen(false)}
        />
      )}

      {/* ═══════════════════════════════════════════
          LIGHTBOX — Airbnb white full-screen
      ═══════════════════════════════════════════ */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[9999] bg-white flex flex-col"
        >
          {/* Top bar */}
          <div className="flex-none flex items-center justify-between px-5 md:px-8 h-[64px] border-b border-line bg-white">
            {/* Close */}
            <button
              onClick={closeLightbox}
              aria-label={T.close}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-surface-alt active:bg-line transition-colors focus:outline-none -ml-2"
            >
              <X className="w-[18px] h-[18px] stroke-[2.5] text-ink" />
            </button>

            {/* Counter */}
            <span className="text-[15px] font-semibold text-ink tracking-tight">
              {activeImage + 1} / {imageUrls.length}
            </span>

            {/* Actions */}
            <div className="flex items-center gap-0.5">
              <button
                onClick={onShare}
                aria-label={T.share}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] font-semibold text-ink underline hover:bg-surface-alt active:bg-line transition-colors focus:outline-none"
              >
                <Share2 className="w-4 h-4 stroke-[2]" />
                <span className="hidden sm:inline">{T.share}</span>
              </button>
              <button
                onClick={onSave}
                aria-label={T.save}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] font-semibold text-ink underline hover:bg-surface-alt active:bg-line transition-colors focus:outline-none"
              >
                <Heart className={cn("w-4 h-4 stroke-[2] transition-colors", saved ? "fill-[#E51D53] text-[#E51D53]" : "")} />
                <span className="hidden sm:inline">{saved ? T.saved : T.save}</span>
              </button>
            </div>
          </div>

          {/* Viewer */}
          <div
            className="flex-1 relative flex items-center justify-center bg-white overflow-hidden px-4 md:px-24 py-4"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            {/* Prev arrow */}
            {imageUrls.length > 1 && (
              <button
                onClick={previousImage}
                aria-label={T.prev}
                className="absolute left-4 md:left-8 z-10 w-10 h-10 md:w-12 md:h-12 bg-white border border-line rounded-full flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.12)] hover:border-ink hover:shadow-[0_2px_16px_rgba(0,0,0,0.2)] active:scale-95 transition-all duration-150 focus:outline-none"
              >
                <ChevronLeft className="w-5 h-5 stroke-[2] -ml-0.5 text-ink" />
              </button>
            )}

            {/* Image + caption */}
            <div
              className="relative flex flex-col items-center gap-4 max-w-full max-h-full"
              onClick={(e) => e.stopPropagation()}
            >
              {!imgLoaded && (
                <div className="absolute inset-0 bg-surface-alt animate-pulse rounded-2xl" />
              )}
              <img loading="lazy" decoding="async"
                key={imageUrls[activeImage]}
                src={sized(imageUrls[activeImage], 2000)}
                alt={images[activeImage]?.caption || `${T.photo} ${activeImage + 1}`}
                onLoad={() => setImgLoaded(true)}
                className={cn(
                  "max-w-full object-contain select-none rounded-2xl transition-opacity duration-200",
                  "max-h-[calc(100svh-200px)] md:max-h-[calc(100svh-180px)]",
                  imgLoaded ? "opacity-100" : "opacity-0"
                )}
                draggable={false}
              />
              {images[activeImage]?.caption && imgLoaded && (
                <p className="text-[14px] text-ink-muted font-normal text-center max-w-[520px] px-4 leading-relaxed">
                  {images[activeImage].caption}
                </p>
              )}
            </div>

            {/* Next arrow */}
            {imageUrls.length > 1 && (
              <button
                onClick={nextImage}
                aria-label={T.next}
                className="absolute right-4 md:right-8 z-10 w-10 h-10 md:w-12 md:h-12 bg-white border border-line rounded-full flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.12)] hover:border-ink hover:shadow-[0_2px_16px_rgba(0,0,0,0.2)] active:scale-95 transition-all duration-150 focus:outline-none"
              >
                <ChevronRight className="w-5 h-5 stroke-2 ml-0.5 text-ink" />
              </button>
            )}
          </div>

          {/* Thumbnail strip */}
          <div
            ref={thumbsRef}
            className="flex-none flex items-center gap-2 px-5 md:px-8 py-3 border-t border-line bg-white overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {imageUrls.map((url, idx) => (
              <button
                key={idx}
                onClick={() => { setImgLoaded(false); setActiveImage(idx); }}
                aria-label={`${T.photo} ${idx + 1}`}
                className={cn(
                  "flex-none w-14 h-11 md:w-[76px] md:h-[58px] rounded-lg overflow-hidden transition-all duration-150 focus:outline-none",
                  activeImage === idx
                    ? "ring-2 ring-offset-1 ring-ink opacity-100"
                    : "opacity-40 hover:opacity-70"
                )}
              >
                <img
                  src={sized(url, 240)}
                  alt={""}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

export default PropertyGallery;