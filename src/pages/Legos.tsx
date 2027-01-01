import { LegoItem, LegoStatus } from "../api/models/lego";
import { useFirebaseLegos, useSaveLego } from "../api/firebase/legos";
import { useSearchLegoSets } from "../api/rebrickable";
import { LibrarySection } from "../components/LibrarySection";
import { MainLayout } from "../components/MainLayout";
import { CardGridSkeleton } from "../components/Skeleton";
import { LegoCard } from "../components/legos/LegoCard";
import { LegoInventory } from "../components/legos/LegoInventory";
import { MocForm } from "../components/legos/MocForm";
import useSearchStore from "../store/searchStore";
import { useDebounce } from "../utils/useDebounce";
import { useState } from "react";

const gridClass = "grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 items-stretch";

const sections: { status: LegoStatus; title: string }[] = [
  { status: "stock", title: "En stock" },
  { status: "wishlist", title: "Wishlist" },
  { status: "built", title: "Construits" },
];

const CardGrid = ({ items }: { items: LegoItem[] }) => (
  <div className={gridClass}>
    {items.map((lego) => <LegoCard key={lego.id} lego={lego} status={lego.status} />)}
  </div>
);

export const LegosPage = () => {
  const searchTerm = useSearchStore((state) => state.query).trim();
  const debouncedQuery = useDebounce(searchTerm, 400);
  const searchQuery = useSearchLegoSets(debouncedQuery);
  const legosQuery = useFirebaseLegos();
  const saveMutation = useSaveLego();
  const [view, setView] = useState<"collection" | "inventory">("collection");
  const [addingMoc, setAddingMoc] = useState(false);

  const legos = [...(legosQuery.data ?? [])].sort(
    (a, b) => (b.userUpdatedAt ?? 0) - (a.userUpdatedAt ?? 0) || a.name.localeCompare(b.name, "fr")
  );
  const needle = searchTerm.toLocaleLowerCase("fr");
  const ownedMatches = legos.filter((lego) =>
    [lego.name, lego.setNum, lego.designer].some((value) => value?.toLocaleLowerCase("fr").includes(needle))
  );
  const results = searchQuery.data?.pages.flatMap((page) => page.sets) ?? [];

  const renderSearch = () => (
    <>
      {ownedMatches.length > 0 && (
        <LibrarySection title="Dans votre collection" count={ownedMatches.length}>
          <CardGrid items={ownedMatches} />
        </LibrarySection>
      )}
      <LibrarySection title="Sets officiels">
        {searchTerm !== debouncedQuery || searchQuery.isLoading ? (
          <CardGridSkeleton />
        ) : results.length > 0 ? (
          <div className={gridClass}>
            {results.map((set) => (
              <LegoCard
                key={set.id}
                lego={set}
                status={legos.find((lego) => lego.id === set.id)?.status}
                onWishlist={legosQuery.data && (() => saveMutation.mutate({ id: set.id, changes: { ...set, status: "wishlist" } }))}
              />
            ))}
          </div>
        ) : !searchQuery.isError && (
          <p className="text-app-muted">Aucun set officiel trouvé.</p>
        )}
        {searchQuery.isError && (
          <p role="alert">{searchQuery.error.message} <button type="button" className="cursor-pointer text-app-primary underline" onClick={() => void (results.length ? searchQuery.fetchNextPage() : searchQuery.refetch())}>Réessayer</button></p>
        )}
        {searchQuery.hasNextPage && !searchQuery.isError && (
          <button type="button" disabled={searchQuery.isFetchingNextPage} onClick={() => void searchQuery.fetchNextPage()} className="mx-auto block cursor-pointer rounded-full border border-app-border px-5 py-2 text-sm font-semibold hover:border-app-primary disabled:opacity-50">
            {searchQuery.isFetchingNextPage ? "Chargement…" : "Voir plus"}
          </button>
        )}
      </LibrarySection>
      <a href={`https://rebrickable.com/search/?q=${encodeURIComponent(searchTerm)}`} target="_blank" rel="noreferrer" className="text-sm text-app-primary underline">
        Chercher « {searchTerm} » parmi les MOC sur Rebrickable
      </a>
    </>
  );

  const renderLibrary = () => {
    if (legosQuery.isLoading) {
      return sections.map(({ status, title }) => <LibrarySection key={status} title={title} loading />);
    }
    if (legosQuery.isError) {
      return <p role="alert">Impossible de charger la collection. <button type="button" className="cursor-pointer text-app-primary underline" onClick={() => void legosQuery.refetch()}>Réessayer</button></p>;
    }
    if (view === "inventory") return <LegoInventory items={legos} />;
    if (legos.length === 0) {
      return <p className="text-app-muted">Votre collection est vide. Recherchez un set ou ajoutez un MOC pour commencer.</p>;
    }
    return sections.map(({ status, title }) => {
      const items = legos.filter((lego) => lego.status === status);
      return items.length > 0 && (
        <LibrarySection key={status} title={title} count={items.length}>
          <CardGrid items={items} />
        </LibrarySection>
      );
    });
  };

  return (
    <MainLayout navSelected="legos">
      <div className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col gap-8 p-4 sm:p-6 md:p-8 lg:p-12">
        <header className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-app-primary">Votre collection partagée</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{searchTerm ? "Recherche" : "Lego"}</h1>
          <p className="text-sm text-app-muted sm:text-base">{searchTerm ? `Résultats pour « ${searchTerm} »` : "Les sets et MOC à acheter, à construire et déjà exposés."}</p>
        </header>

        <div className="flex flex-wrap items-center gap-3">
          {!searchTerm && (
            <div role="group" aria-label="Affichage" className="flex rounded-full border border-app-border bg-app-surface p-1">
              {([["collection", "Collection"], ["inventory", "Rangement"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)} className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-semibold ${view === value ? "bg-app-primary text-white" : "text-app-muted"}`}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <button type="button" aria-expanded={addingMoc} disabled={!legosQuery.data} onClick={() => setAddingMoc(!addingMoc)} className="cursor-pointer rounded-full border border-app-primary/50 px-4 py-2 text-sm font-semibold text-app-primary hover:bg-app-primary-soft disabled:opacity-50">
            + Ajouter un MOC
          </button>
        </div>

        {addingMoc && (
          <section aria-label="Ajouter un MOC" className="max-w-2xl rounded-xl border border-app-border p-4">
            <MocForm existingIds={legos.map((lego) => lego.id)} onDone={() => setAddingMoc(false)} />
          </section>
        )}

        {saveMutation.isError && <p role="alert" className="text-app-danger">Impossible d'ajouter le set. Réessayez.</p>}

        {searchTerm ? renderSearch() : renderLibrary()}

        <p className="mt-auto text-xs text-app-muted">
          Données des sets officiels : <a href="https://rebrickable.com" target="_blank" rel="noreferrer" className="underline">Rebrickable</a>.
        </p>
      </div>
    </MainLayout>
  );
};
