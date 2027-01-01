import { FormEvent, useState } from "react";
import { useSaveLego } from "../../api/firebase/legos";
import { LegoItem, LegoStatus } from "../../api/models/lego";
import { legoStatusLabels, parseMocUrl, safeHttpUrl, toLegoId } from "../../utils/lego";

const fieldClass = "w-full rounded-lg border border-app-border bg-app-surface px-3 py-2 text-sm text-app-text outline-none focus:border-app-primary";

export const MocForm = ({
  item,
  existingIds = [],
  onDone,
}: {
  item?: LegoItem;
  existingIds?: string[];
  onDone: () => void;
}) => {
  const saveMutation = useSaveLego();
  const [url, setUrl] = useState(item?.url ?? "");
  const [name, setName] = useState(item?.name ?? "");
  const [designer, setDesigner] = useState(item?.designer ?? "");
  const [parts, setParts] = useState(item?.parts?.toString() ?? "");
  const [image, setImage] = useState(item?.image ?? "");
  const [status, setStatus] = useState<LegoStatus>("wishlist");
  const [duplicate, setDuplicate] = useState(false);

  const handleUrl = (value: string) => {
    setUrl(value);
    setDuplicate(false);
    const moc = parseMocUrl(value);
    if (!moc) return;
    if (!name && moc.name) setName(moc.name);
    if (!designer && moc.designer) setDesigner(moc.designer);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    const setNum = parseMocUrl(url)?.setNum;
    const id = item?.id ?? toLegoId(setNum ?? `moc-${Date.now()}`);
    if (!item && existingIds.includes(id)) {
      setDuplicate(true);
      return;
    }
    saveMutation.mutate(
      {
        id,
        changes: {
          ...(item ? {} : { id, source: "moc", status }),
          name: name.trim(),
          setNum: setNum ?? item?.setNum ?? null,
          designer: designer.trim() || null,
          parts: Number(parts) > 0 ? Math.round(Number(parts)) : null,
          image: safeHttpUrl(image) ?? null,
          url: safeHttpUrl(url) ?? null,
        },
      },
      { onSuccess: onDone }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
      <label className="text-xs text-app-muted sm:col-span-2">
        Lien de la fiche MOC (remplit le nom et le créateur)
        <input type="url" value={url} onChange={(event) => handleUrl(event.target.value)} placeholder="https://rebrickable.com/mocs/MOC-…" className={fieldClass} />
      </label>
      <label className="text-xs text-app-muted">
        Nom *
        <input required value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} />
      </label>
      <label className="text-xs text-app-muted">
        Créateur
        <input value={designer} onChange={(event) => setDesigner(event.target.value)} className={fieldClass} />
      </label>
      <label className="text-xs text-app-muted">
        Nombre de pièces
        <input type="number" min="1" step="1" value={parts} onChange={(event) => setParts(event.target.value)} className={fieldClass} />
      </label>
      <label className="text-xs text-app-muted">
        URL d'une image (facultatif)
        <input type="url" value={image} onChange={(event) => setImage(event.target.value)} className={fieldClass} />
      </label>
      {!item && (
        <label className="text-xs text-app-muted">
          État
          <select value={status} onChange={(event) => setStatus(event.target.value as LegoStatus)} className={fieldClass}>
            {Object.entries(legoStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      )}
      {duplicate && <p role="alert" className="text-sm text-app-warning sm:col-span-2">Ce MOC est déjà dans votre collection.</p>}
      {saveMutation.isError && <p role="alert" className="text-sm text-app-danger sm:col-span-2">Impossible d'enregistrer le MOC.</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={saveMutation.isPending} className="cursor-pointer rounded-lg bg-app-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {item ? "Enregistrer" : "Ajouter le MOC"}
        </button>
        <button type="button" onClick={onDone} className="cursor-pointer rounded-lg border border-app-border px-4 py-2 text-sm text-app-muted">
          Annuler
        </button>
      </div>
    </form>
  );
};
