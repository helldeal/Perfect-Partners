import { useRef, useState } from "react";
import { LegoEntry } from "../../api/models/lego";
import { LegoImage } from "./LegoCard";

const brickLinkTypes = [
  { code: "SN", label: "Set" },
  { code: "ON", label: "Boîte" },
  { code: "IN", label: "Notice" },
];

const getSlides = (lego: LegoEntry) => [
  ...(lego.image ? [{ src: lego.image, label: "Photo principale" }] : []),
  ...(lego.source === "official" && lego.setNum
    ? brickLinkTypes.map(({ code, label }) => ({
        src: `https://img.bricklink.com/ItemImage/${code}/0/${encodeURIComponent(lego.setNum!)}.png`,
        label,
      }))
    : []),
];

const arrowClass = "absolute top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-app-surface/90 text-2xl text-app-text hover:bg-app-surface-elevated disabled:hidden";

export const LegoCarousel = ({ lego }: { lego: LegoEntry }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const slides = getSlides(lego).filter((slide) => !failed.includes(slide.src));
  const index = Math.min(position, slides.length - 1);

  if (slides.length === 0) {
    return <LegoImage lego={{ ...lego, image: undefined }} className="h-64 w-full rounded-xl sm:h-96" />;
  }

  const goTo = (target: number) => {
    const track = trackRef.current;
    track?.scrollTo({ left: target * track.clientWidth });
  };

  return (
    <section aria-roledescription="carrousel" aria-label={`Images de ${lego.name}`} className="space-y-2">
      <div className="relative">
        <div
          ref={trackRef}
          tabIndex={0}
          onScroll={(event) => {
            const { scrollLeft, clientWidth } = event.currentTarget;
            if (clientWidth) setPosition(Math.round(scrollLeft / clientWidth));
          }}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-xl bg-white [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-app-primary motion-safe:scroll-smooth"
        >
          {slides.map((slide) => (
            <img
              key={slide.src}
              src={slide.src}
              alt={`${lego.name} — ${slide.label}`}
              onError={() => setFailed((current) => [...current, slide.src])}
              className="h-64 w-full shrink-0 snap-center object-contain p-2 sm:h-96"
            />
          ))}
        </div>
        {slides.length > 1 && (
          <>
            <button type="button" aria-label="Image précédente" disabled={index === 0} onClick={() => goTo(index - 1)} className={`${arrowClass} left-2`}>‹</button>
            <button type="button" aria-label="Image suivante" disabled={index === slides.length - 1} onClick={() => goTo(index + 1)} className={`${arrowClass} right-2`}>›</button>
          </>
        )}
      </div>
      {slides.length > 1 && (
        <p aria-live="polite" className="text-center text-xs text-app-muted">
          {slides[index].label} · {index + 1}/{slides.length}
        </p>
      )}
    </section>
  );
};
