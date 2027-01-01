import { ReactEventHandler } from "react";
import { LegoEntry, LegoStatus } from "../../api/models/lego";
import { useOpenLego } from "../../hooks/useOpenLego";
import { legoStatusLabels } from "../../utils/lego";

const statusStyles: Record<LegoStatus, string> = {
  wishlist: "border-app-accent/40 bg-app-accent-soft text-app-accent",
  stock: "border-app-warning/40 bg-app-warning-soft text-app-warning",
  built: "border-app-success/40 bg-app-success-soft text-app-success",
};

export const LegoImage = ({
  lego,
  className = "",
  onLoad,
}: {
  lego: LegoEntry;
  className?: string;
  onLoad?: ReactEventHandler<HTMLImageElement>;
}) =>
  lego.image ? (
    <img src={lego.image} alt="" loading="lazy" onLoad={onLoad} className={`bg-white object-contain p-2 ${className}`} />
  ) : (
    <div aria-hidden="true" className={`flex items-center justify-center bg-app-surface-elevated text-3xl ${className}`}>
      🧱
    </div>
  );

export const LegoCard = ({
  lego,
  status,
  onWishlist,
}: {
  lego: LegoEntry;
  status?: LegoStatus;
  onWishlist?: () => void;
}) => {
  const openLego = useOpenLego();

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-app-border bg-app-surface transition-colors hover:border-app-primary/60">
      <button type="button" onClick={() => openLego(lego)} className="flex flex-1 cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:outline-app-primary">
        <LegoImage lego={lego} className="aspect-[4/3] w-full" />
        <span className="flex w-full flex-1 flex-col gap-1 p-3">
          <span className="line-clamp-2 text-sm font-semibold">{lego.name}</span>
          <span className="text-xs text-app-muted">
            {[lego.setNum, lego.year, lego.parts && `${lego.parts} pièces`].filter(Boolean).join(" · ")}
          </span>
          <span className="mt-auto flex flex-wrap gap-1.5 pt-2 text-[10px] font-semibold uppercase tracking-wide">
            {lego.source === "moc" && (
              <span className="rounded-full border border-app-primary/40 bg-app-primary-soft px-2 py-0.5 text-app-primary">MOC</span>
            )}
            {status && (
              <span className={`rounded-full border px-2 py-0.5 ${statusStyles[status]}`}>{legoStatusLabels[status]}</span>
            )}
          </span>
        </span>
      </button>
      {!status && onWishlist && (
        <button type="button" onClick={onWishlist} className="cursor-pointer border-t border-app-border px-3 py-2 text-xs font-semibold text-app-primary hover:bg-app-primary-soft focus-visible:outline-2 focus-visible:outline-app-primary">
          + Ajouter à la wishlist
        </button>
      )}
    </article>
  );
};
