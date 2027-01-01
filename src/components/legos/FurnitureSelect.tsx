import { FormEvent, useState } from "react";
import { useFirebaseFurniture, usePlaceLego, useSaveFurniture } from "../../api/firebase/legoLayout";
import { LegoItem } from "../../api/models/lego";
import { createFurniture } from "../../utils/legoLayout";

const NEW_FURNITURE = "__new__";
const fieldClass = "rounded-lg border border-app-border bg-app-surface px-3 py-2 text-sm text-app-text outline-none focus:border-app-primary";

export const FurnitureSelect = ({ item }: { item: LegoItem }) => {
  const furnitureQuery = useFirebaseFurniture();
  const saveFurniture = useSaveFurniture();
  const placeLego = usePlaceLego();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const furniture = [...(furnitureQuery.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
  const selected = furniture.some((entry) => entry.id === item.furniture) ? item.furniture : "";

  const assign = (id: string | null) => placeLego.mutate({ id: item.id, furniture: id, placement: null });

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    const value = name.trim();
    if (!value) return;
    let target = furniture.find((entry) => entry.name.toLocaleLowerCase("fr") === value.toLocaleLowerCase("fr"));
    if (!target) {
      target = createFurniture(value, furniture);
      try {
        await saveFurniture.mutateAsync(target);
      } catch {
        return;
      }
    }
    if (target.id !== selected) assign(target.id);
    setAdding(false);
    setName("");
  };

  return (
    <div className="space-y-2">
      <label className="flex flex-wrap items-center gap-3 text-sm text-app-muted">
        Meuble
        <select
          value={adding ? NEW_FURNITURE : selected}
          disabled={!furnitureQuery.data}
          onChange={(event) => {
            const value = event.target.value;
            setAdding(value === NEW_FURNITURE);
            if (value !== NEW_FURNITURE) assign(value || null);
          }}
          className={`${fieldClass} min-w-52 cursor-pointer`}
        >
          <option value="">Aucun</option>
          {furniture.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          <option value={NEW_FURNITURE}>+ Nouveau meuble…</option>
        </select>
      </label>
      {adding && (
        <form onSubmit={handleAdd} className="flex flex-wrap gap-2">
          <input autoFocus value={name} onChange={(event) => setName(event.target.value)} aria-label="Nom du nouveau meuble" placeholder="Ex. Bibliothèque salon" className={fieldClass} />
          <button type="submit" disabled={!name.trim() || saveFurniture.isPending} className="cursor-pointer rounded-lg bg-app-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Ajouter</button>
        </form>
      )}
      {(furnitureQuery.isError || saveFurniture.isError || placeLego.isError) && (
        <p role="alert" className="text-sm text-app-danger">Impossible d'enregistrer le meuble.</p>
      )}
    </div>
  );
};
