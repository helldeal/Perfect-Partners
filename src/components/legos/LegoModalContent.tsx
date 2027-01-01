import { useEffect, useRef, useState } from "react";
import { useDeleteLego, useFirebaseLegos, useSaveLego } from "../../api/firebase/legos";
import { LegoModal, LegoStatus } from "../../api/models/lego";
import { legoStatusLabels } from "../../utils/lego";
import { FurnitureSelect } from "./FurnitureSelect";
import { LegoCarousel } from "./LegoCarousel";
import { LegoSetDetails } from "./LegoSetDetails";
import { MocForm } from "./MocForm";

export const LegoModalContent = ({ item }: { item: LegoModal }) => {
  const legosQuery = useFirebaseLegos();
  const saveMutation = useSaveLego();
  const deleteMutation = useDeleteLego();
  const [editing, setEditing] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  // Un set similaire ouvre sa fiche dans la même modale : revenir en haut.
  useEffect(() => {
    topRef.current?.scrollIntoView({ block: "start" });
  }, []);
  const stored = legosQuery.data?.find((lego) => lego.id === item.lego.id);
  const lego = stored ?? item.lego;
  const busy = !legosQuery.data || saveMutation.isPending || deleteMutation.isPending;

  const setStatus = (status: LegoStatus) => {
    if (status === stored?.status) return;
    saveMutation.mutate({
      id: lego.id,
      changes: {
        ...(stored ? {} : item.lego),
        status,
        ...(status === "built" ? {} : { furniture: null, placement: null }),
      },
    });
  };

  return (
    <div ref={topRef} className="flex flex-col gap-5 px-4 pb-8 pt-14 sm:px-8">
      <LegoCarousel key={lego.image ?? ""} lego={lego} />
      <div className="space-y-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{lego.name}</h1>
        <p className="text-sm text-app-muted">
          {[
            lego.source === "moc" ? "MOC" : "Set officiel",
            lego.setNum,
            lego.year,
            lego.parts && `${lego.parts} pièces`,
            lego.designer && `par ${lego.designer}`,
          ].filter(Boolean).join(" · ")}
        </p>
        {lego.url && (
          <a href={lego.url} target="_blank" rel="noreferrer" className="inline-block text-sm text-app-primary underline">
            {lego.url.includes("rebrickable.com") ? "Voir la fiche sur Rebrickable" : "Voir la fiche"}
          </a>
        )}
      </div>

      <div role="group" aria-label="État" className="flex flex-wrap gap-2">
        {(Object.keys(legoStatusLabels) as LegoStatus[]).map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={stored?.status === status}
            disabled={busy}
            onClick={() => setStatus(status)}
            className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold disabled:opacity-50 ${stored?.status === status ? "border-app-primary bg-app-primary text-white" : "border-app-border bg-app-surface text-app-muted hover:border-app-primary/60"}`}
          >
            {legoStatusLabels[status]}
          </button>
        ))}
      </div>

      {(legosQuery.isError || saveMutation.isError || deleteMutation.isError) && (
        <p role="alert" className="text-sm text-app-danger">Impossible d'accéder à la collection Lego. Réessayez.</p>
      )}

      {stored?.status === "built" && <FurnitureSelect key={stored.id} item={stored} />}

      {stored && editing && <MocForm item={stored} onDone={() => setEditing(false)} />}

      {stored && (
        <div className="flex gap-4 text-sm">
          {stored.source === "moc" && !editing && (
            <button type="button" onClick={() => setEditing(true)} className="cursor-pointer text-app-primary underline">Modifier le MOC</button>
          )}
          <button type="button" disabled={busy} onClick={() => deleteMutation.mutate(stored.id)} className="cursor-pointer text-app-danger underline disabled:opacity-50">
            Retirer de la collection
          </button>
        </div>
      )}

      {lego.source === "official" && lego.setNum && (
        <LegoSetDetails lego={lego} setNum={lego.setNum} />
      )}
    </div>
  );
};
