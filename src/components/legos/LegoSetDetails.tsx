import { useFirebaseLegos, useSaveLego } from "../../api/firebase/legos";
import { LegoEntry } from "../../api/models/lego";
import { useLegoMinifigCount, useLegoSetTheme, useLegoThemeSets } from "../../api/rebrickable";
import { getSimilarSets } from "../../utils/lego";
import { RelatedSkeleton, Skeleton } from "../Skeleton";
import { LegoCard } from "./LegoCard";

export const LegoSetDetails = ({ lego, setNum }: { lego: LegoEntry; setNum: string }) => {
  const themeQuery = useLegoSetTheme(setNum);
  const minifigQuery = useLegoMinifigCount(setNum);
  const themeSetsQuery = useLegoThemeSets(themeQuery.data?.id);
  const legosQuery = useFirebaseLegos();
  const saveMutation = useSaveLego();
  const similarSets = getSimilarSets(themeSetsQuery.data ?? [], lego);
  const minifigs = minifigQuery.data;
  const failed = [themeQuery, minifigQuery, themeSetsQuery].filter((query) => query.isError);

  return (
    <>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">À propos</h2>
        {themeQuery.isLoading || minifigQuery.isLoading ? (
          <Skeleton className="h-12 w-full" />
        ) : (
          <p className="text-sm leading-relaxed text-app-muted">
            {lego.name} est un set Lego
            {themeQuery.data && ` du thème ${themeQuery.data.name}`}
            {lego.year && `, sorti en ${lego.year}`}.
            {lego.parts ? ` Il compte ${lego.parts.toLocaleString("fr-FR")} pièce${lego.parts > 1 ? "s" : ""}.` : ""}
            {minifigs !== undefined && (minifigs > 0
              ? ` Il comprend ${minifigs} minifigurine${minifigs > 1 ? "s" : ""}.`
              : " Aucune minifigurine n'est répertoriée.")}
          </p>
        )}
        {failed.length > 0 && (
          <p role="alert" className="text-sm text-app-danger">
            {failed[0].error?.message}{" "}
            <button type="button" className="cursor-pointer text-app-primary underline" onClick={() => failed.forEach((query) => void query.refetch())}>Réessayer</button>
          </p>
        )}
      </section>

      {themeQuery.isLoading || themeSetsQuery.isLoading ? (
        <RelatedSkeleton title="Sets similaires" />
      ) : themeSetsQuery.data && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Sets similaires</h2>
          {similarSets.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
              {similarSets.map((set) => (
                <LegoCard
                  key={set.id}
                  lego={set}
                  status={legosQuery.data?.find((item) => item.id === set.id)?.status}
                  onWishlist={legosQuery.data && (() => saveMutation.mutate({ id: set.id, changes: { ...set, status: "wishlist" } }))}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-app-muted">Aucun autre set dans ce thème.</p>
          )}
          {saveMutation.isError && <p role="alert" className="text-sm text-app-danger">Impossible d'ajouter le set. Réessayez.</p>}
        </section>
      )}
    </>
  );
};
