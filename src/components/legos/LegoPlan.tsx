import { KeyboardEvent, PointerEvent as ReactPointerEvent, SyntheticEvent, useEffect, useRef, useState } from "react";
import { LegoFurniture, LegoItem, LegoPlacement } from "../../api/models/lego";
import {
  createFurniture,
  defaultSetSize,
  fitFurniture,
  fitPlacement,
  getPlacements,
  HEADER_HEIGHT,
  PLAN_WIDTH,
  SET_RATIO,
} from "../../utils/legoLayout";
import { LegoImage } from "./LegoCard";

type Selection = { type: "set" | "furniture"; id: string };

type Drag = Selection & {
  mode: "move" | "resize";
  startX: number;
  startY: number;
  x: number;
  y: number;
};

const fieldClass = "rounded-lg border border-app-border bg-app-surface px-3 py-2 text-sm text-app-text outline-none focus:border-app-primary";
const buttonClass = "cursor-pointer rounded-lg border border-app-border bg-app-surface px-3 py-2 text-sm hover:border-app-primary disabled:cursor-default disabled:opacity-40";
const handleClass = "absolute -bottom-2 -right-2 z-10 flex h-6 w-6 touch-none cursor-nwse-resize items-center justify-center rounded-full border-2 border-white bg-app-primary text-xs text-white shadow";

const percent = (value: number, total: number) => `${(value / total) * 100}%`;

// Valide le renommage en cours avant de changer de sélection.
const blurActiveField = () => {
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
};

const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-10, 0],
  ArrowRight: [10, 0],
  ArrowUp: [0, -10],
  ArrowDown: [0, 10],
};

export const LegoPlan = ({
  furniture,
  items,
  onSaveFurniture,
  onDeleteFurniture,
  onPlace,
  onOpen,
}: {
  furniture: LegoFurniture[];
  items: LegoItem[];
  onSaveFurniture: (furniture: LegoFurniture) => void;
  onDeleteFurniture: (id: string) => void;
  onPlace: (id: string, furniture: string | null, placement: LegoPlacement | null) => void;
  onOpen: (item: LegoItem) => void;
}) => {
  const [editing, setEditing] = useState(false);
  const [zoom, setZoom] = useState(() => (window.innerWidth < 640 ? 2 : 1));
  const [selected, setSelected] = useState<Selection | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [newName, setNewName] = useState("");
  const planRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const stopDrag = useRef<() => void>(undefined);

  useEffect(() => () => stopDrag.current?.(), []);

  const [ratios, setRatios] = useState<Record<string, number>>({});
  const ratioOf = (item: LegoItem) => ratios[item.image ?? ""] ?? SET_RATIO;
  const measure = (event: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    const src = event.currentTarget.getAttribute("src");
    if (src && naturalWidth) setRatios((current) => ({ ...current, [src]: naturalHeight / naturalWidth }));
  };

  const ids = new Set(furniture.map((entry) => entry.id));
  const tray = items.filter((item) => !item.furniture || !ids.has(item.furniture));
  const placed = furniture.flatMap((entry) =>
    getPlacements(items, entry, ratioOf).map((value) => ({ ...value, furniture: entry }))
  );
  const topZ = Math.max(0, ...placed.map((entry) => entry.placement.z));
  const planHeight = Math.max(600, ...furniture.map((entry) => entry.y + entry.height + 80));

  const selectedSet = selected?.type === "set" ? placed.find((entry) => entry.item.id === selected.id) : undefined;
  const selectedFurniture = selected?.type === "furniture" ? furniture.find((entry) => entry.id === selected.id) : undefined;

  const toPlan = (pixels: number) => (pixels * PLAN_WIDTH) / (planRef.current?.clientWidth || PLAN_WIDTH);

  const previewFurniture = (entry: LegoFurniture) => {
    if (drag?.type !== "furniture" || drag.id !== entry.id) return entry;
    const dx = toPlan(drag.x - drag.startX);
    const dy = toPlan(drag.y - drag.startY);
    return fitFurniture(
      drag.mode === "move"
        ? { ...entry, x: entry.x + dx, y: entry.y + dy }
        : { ...entry, width: Math.min(entry.width + dx, PLAN_WIDTH - entry.x), height: entry.height + dy }
    );
  };

  const drop = (finished: Drag) => {
    const dx = toPlan(finished.x - finished.startX);
    const dy = toPlan(finished.y - finished.startY);

    if (finished.type === "furniture") {
      const entry = furniture.find((value) => value.id === finished.id);
      if (!entry) return;
      onSaveFurniture(
        fitFurniture(
          finished.mode === "move"
            ? { ...entry, x: entry.x + dx, y: entry.y + dy }
            : { ...entry, width: Math.min(entry.width + dx, PLAN_WIDTH - entry.x), height: entry.height + dy }
        )
      );
      return;
    }

    const current = placed.find((entry) => entry.item.id === finished.id);
    if (current && finished.mode === "resize") {
      onPlace(
        finished.id,
        current.furniture.id,
        fitPlacement({ ...current.placement, size: current.placement.size + dx }, current.furniture, current.ratio)
      );
      return;
    }

    const trayRect = trayRef.current?.getBoundingClientRect();
    if (trayRect && finished.x >= trayRect.left && finished.x <= trayRect.right && finished.y >= trayRect.top && finished.y <= trayRect.bottom) {
      if (current) onPlace(finished.id, null, null);
      return;
    }

    const planRect = planRef.current?.getBoundingClientRect();
    if (!planRect) return;
    const pointerX = toPlan(finished.x - planRect.left);
    const pointerY = toPlan(finished.y - planRect.top);
    const target = [...furniture].reverse().find(
      (entry) => pointerX >= entry.x && pointerX <= entry.x + entry.width && pointerY >= entry.y && pointerY <= entry.y + entry.height
    );
    // Lâché hors d'un meuble : le set reste à sa place.
    if (!target) return;

    const item = items.find((value) => value.id === finished.id);
    if (!item) return;
    const ratio = ratioOf(item);
    const size = current?.placement.size ?? defaultSetSize(ratio);
    const position = current
      ? {
          x: current.furniture.x + current.placement.x + dx - target.x,
          y: current.furniture.y + current.placement.y + dy - target.y,
        }
      : { x: pointerX - target.x - size / 2, y: pointerY - target.y - HEADER_HEIGHT - (size * ratio) / 2 };
    onPlace(finished.id, target.id, fitPlacement({ ...position, size, z: topZ + 1 }, target, ratio));
  };

  const startDrag = (event: ReactPointerEvent, target: Selection, mode: Drag["mode"] = "move") => {
    if (!editing || event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    stopDrag.current?.();
    blurActiveField();
    setSelected(target);
    const pointerId = event.pointerId;
    let current: Drag = { ...target, mode, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY };
    let moved = false;

    const move = (next: PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      moved ||= Math.hypot(next.clientX - current.startX, next.clientY - current.startY) > 4;
      if (!moved) return;
      current = { ...current, x: next.clientX, y: next.clientY };
      setDrag(current);
    };
    const end = (next: PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      stopDrag.current?.();
      if (moved && next.type === "pointerup") drop(current);
    };

    stopDrag.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      setDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const resizeSet = (entry: (typeof placed)[number], delta: number) =>
    onPlace(entry.item.id, entry.furniture.id, fitPlacement({ ...entry.placement, size: entry.placement.size + delta }, entry.furniture, entry.ratio));

  const handleSetKey = (event: KeyboardEvent, entry: (typeof placed)[number]) => {
    if (!editing) return;
    const step = arrows[event.key];
    if (step) {
      event.preventDefault();
      onPlace(entry.item.id, entry.furniture.id, fitPlacement({ ...entry.placement, x: entry.placement.x + step[0], y: entry.placement.y + step[1] }, entry.furniture, entry.ratio));
    } else if (event.key === "+" || event.key === "-") {
      resizeSet(entry, event.key === "+" ? 10 : -10);
    }
  };

  const handleFurnitureKey = (event: KeyboardEvent, entry: LegoFurniture) => {
    const step = arrows[event.key];
    if (!editing || !step) return;
    event.preventDefault();
    onSaveFurniture(fitFurniture(
      event.shiftKey
        ? { ...entry, width: Math.min(entry.width + step[0], PLAN_WIDTH - entry.x), height: entry.height + step[1] }
        : { ...entry, x: entry.x + step[0], y: entry.y + step[1] }
    ));
  };

  const addFurniture = () => {
    const name = newName.trim();
    if (!name) return;
    const created = createFurniture(name, furniture);
    onSaveFurniture(created);
    setSelected({ type: "furniture", id: created.id });
    setNewName("");
  };

  const dragged = drag?.mode === "move" && drag.type === "set" ? tray.find((item) => item.id === drag.id) : undefined;

  return (
    // Un glisser natif (image ou texte sélectionné) annulerait le geste en cours.
    <div className={`space-y-4 ${editing ? "select-none" : ""}`} onDragStart={(event) => event.preventDefault()}>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-pressed={editing}
          onClick={() => { setEditing(!editing); setSelected(null); }}
          className={`cursor-pointer rounded-full px-5 py-2 text-sm font-semibold ${editing ? "bg-app-primary text-white" : "border border-app-primary/50 text-app-primary hover:bg-app-primary-soft"}`}
        >
          {editing ? "✓ Terminer" : "Organiser"}
        </button>
        {editing && (
          <form onSubmit={(event) => { event.preventDefault(); addFurniture(); }} className="flex gap-2">
            <input value={newName} onChange={(event) => setNewName(event.target.value)} aria-label="Nom du nouveau meuble" placeholder="Nouveau meuble" className={`${fieldClass} w-40`} />
            <button type="submit" disabled={!newName.trim()} className={buttonClass}>+ Ajouter</button>
          </form>
        )}
        <div className="ml-auto flex items-center gap-2 text-xs text-app-muted">
          <button type="button" aria-label="Dézoomer" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)} className={buttonClass}>−</button>
          {zoom * 100} %
          <button type="button" aria-label="Zoomer" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)} className={buttonClass}>+</button>
        </div>
      </div>

      {editing && (
        <div className="flex h-14 items-center gap-2 overflow-x-auto whitespace-nowrap rounded-xl border border-app-primary/40 bg-app-primary-soft/40 px-3 text-sm [&>button]:shrink-0 [&>input]:shrink-0 [&>span]:shrink-0">
          {selectedSet ? (
            <>
              <span className="mr-2 max-w-48 truncate font-semibold">{selectedSet.item.name}</span>
              <button type="button" className={buttonClass} onClick={() => onPlace(selectedSet.item.id, selectedSet.furniture.id, { ...selectedSet.placement, z: topZ + 1 })}>Devant</button>
              <button type="button" className={buttonClass} onClick={() => onPlace(selectedSet.item.id, selectedSet.furniture.id, { ...selectedSet.placement, z: Math.min(0, ...placed.map((entry) => entry.placement.z)) - 1 })}>Derrière</button>
              <button type="button" aria-label="Réduire le set" className={buttonClass} onClick={() => resizeSet(selectedSet, -15)}>Réduire</button>
              <button type="button" aria-label="Agrandir le set" className={buttonClass} onClick={() => resizeSet(selectedSet, 15)}>Agrandir</button>
              <button type="button" className={buttonClass} onClick={() => onOpen(selectedSet.item)}>Fiche</button>
              <button type="button" className={buttonClass} onClick={() => onPlace(selectedSet.item.id, null, null)}>Retirer du meuble</button>
            </>
          ) : selectedFurniture ? (
            <>
              <input
                key={selectedFurniture.id}
                aria-label="Nom du meuble"
                defaultValue={selectedFurniture.name}
                onBlur={(event) => {
                  const name = event.target.value.trim();
                  if (name && name !== selectedFurniture.name) onSaveFurniture({ ...selectedFurniture, name });
                }}
                onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
                className={`${fieldClass} w-52`}
              />
              <button
                type="button"
                className={`${buttonClass} text-app-danger`}
                onClick={() => {
                  if (!window.confirm(`Supprimer « ${selectedFurniture.name} » ? Ses sets repasseront dans « À placer ».`)) return;
                  placed.filter((entry) => entry.furniture.id === selectedFurniture.id).forEach((entry) => onPlace(entry.item.id, null, null));
                  onDeleteFurniture(selectedFurniture.id);
                  setSelected(null);
                }}
              >
                Supprimer le meuble
              </button>
            </>
          ) : (
            <span className="text-app-muted">Glissez un meuble par son titre, ou un set. La pastille bleue redimensionne.</span>
          )}
        </div>
      )}

      {(editing || tray.length > 0) && (
        <div ref={trayRef} className="rounded-xl border border-dashed border-app-border p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-app-muted">À placer ({tray.length})</p>
          <div className="flex min-h-16 flex-wrap gap-2">
            {tray.map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.name}
                aria-label={item.name}
                onPointerDown={(event) => startDrag(event, { type: "set", id: item.id })}
                onClick={() => { if (!editing) onOpen(item); }}
                className={`h-16 w-20 overflow-hidden rounded-lg ${editing ? "touch-none cursor-grab" : "cursor-pointer"} ${drag?.id === item.id ? "opacity-40" : ""}`}
              >
                <LegoImage lego={item} onLoad={measure} className="pointer-events-none h-full w-full" />
              </button>
            ))}
            {tray.length === 0 && <span className="self-center text-xs text-app-muted">Déposez un set ici pour le retirer de son meuble.</span>}
          </div>
        </div>
      )}

      <div className="max-h-[75vh] overflow-auto rounded-xl border border-app-border">
        <div
          ref={planRef}
          onPointerDown={() => { blurActiveField(); setSelected(null); }}
          className="relative isolate"
          style={{
            width: `${zoom * 100}%`,
            aspectRatio: `${PLAN_WIDTH} / ${planHeight}`,
            backgroundImage: editing ? "radial-gradient(var(--app-border) 1px, transparent 1px)" : undefined,
            backgroundSize: "20px 20px",
          }}
        >
          {furniture.length === 0 && (
            <p className="absolute inset-x-4 top-8 text-center text-sm text-app-muted">Aucun meuble. Cliquez sur « Organiser » pour en ajouter un.</p>
          )}
          {furniture.map((entry) => {
            const shown = previewFurniture(entry);
            const sets = placed.filter((value) => value.furniture.id === entry.id);
            const active = drag?.id === entry.id || sets.some((value) => value.item.id === drag?.id);
            const isSelected = editing && selected?.id === entry.id;
            return (
              <div
                key={entry.id}
                onPointerDown={(event) => { if (editing) { event.stopPropagation(); blurActiveField(); setSelected({ type: "furniture", id: entry.id }); } }}
                className={`absolute flex flex-col rounded-lg border-4 border-app-border bg-app-surface-elevated ${isSelected ? "!border-app-primary" : ""}`}
                style={{
                  left: percent(shown.x, PLAN_WIDTH),
                  top: percent(shown.y, planHeight),
                  width: percent(shown.width, PLAN_WIDTH),
                  height: percent(shown.height, planHeight),
                  zIndex: active ? 2 : 1,
                }}
              >
                <button
                  type="button"
                  onPointerDown={(event) => startDrag(event, { type: "furniture", id: entry.id })}
                  onKeyDown={(event) => handleFurnitureKey(event, entry)}
                  onFocus={() => { if (editing) setSelected({ type: "furniture", id: entry.id }); }}
                  className={`w-full shrink-0 truncate bg-app-border px-2 text-left text-xs font-semibold ${editing ? "touch-none cursor-move" : "cursor-default"}`}
                  style={{ height: percent(HEADER_HEIGHT, shown.height) }}
                >
                  {entry.name}
                </button>
                <div className="relative flex-1">
                  {sets.map((value) => {
                    const { item, ratio } = value;
                    let placement = fitPlacement(value.placement, shown, ratio);
                    let offset: string | undefined;
                    if (drag?.type === "set" && drag.id === item.id) {
                      if (drag.mode === "move") offset = `translate(${drag.x - drag.startX}px, ${drag.y - drag.startY}px)`;
                      else placement = fitPlacement({ ...placement, size: placement.size + toPlan(drag.x - drag.startX) }, shown, ratio);
                    }
                    const setSelectedHere = editing && selected?.id === item.id;
                    const bodyHeight = shown.height - HEADER_HEIGHT;
                    return (
                      <div
                        key={item.id}
                        className="absolute"
                        style={{
                          left: percent(placement.x, shown.width),
                          top: percent(placement.y, bodyHeight),
                          width: percent(placement.size, shown.width),
                          aspectRatio: 1 / ratio,
                          zIndex: drag?.id === item.id ? 100000 : placement.z - Math.min(0, ...sets.map((other) => other.placement.z)) + 1,
                          transform: offset,
                        }}
                      >
                        <button
                          type="button"
                          title={item.name}
                          aria-label={item.name}
                          onPointerDown={(event) => startDrag(event, { type: "set", id: item.id })}
                          onClick={() => { if (!editing) onOpen(item); }}
                          onFocus={() => { if (editing) setSelected({ type: "set", id: item.id }); }}
                          onKeyDown={(event) => handleSetKey(event, value)}
                          className={`block h-full w-full overflow-hidden rounded-md shadow-md ${editing ? "touch-none cursor-grab" : "cursor-pointer transition-transform hover:scale-105"} ${setSelectedHere ? "ring-2 ring-app-primary" : ""}`}
                        >
                          <LegoImage lego={item} onLoad={measure} className="pointer-events-none h-full w-full !p-0" />
                        </button>
                        {setSelectedHere && (
                          <span aria-hidden="true" onPointerDown={(event) => startDrag(event, { type: "set", id: item.id }, "resize")} className={handleClass}>⤡</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {isSelected && (
                  <span aria-hidden="true" onPointerDown={(event) => startDrag(event, { type: "furniture", id: entry.id }, "resize")} className={handleClass}>⤡</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {dragged && drag && (
        <div className="pointer-events-none fixed z-50 h-16 w-20 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-lg shadow-xl" style={{ left: drag.x, top: drag.y }}>
          <LegoImage lego={dragged} className="h-full w-full" />
        </div>
      )}
    </div>
  );
};
