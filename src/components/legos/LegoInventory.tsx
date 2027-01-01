import {
  useDeleteFurniture,
  useFirebaseFurniture,
  usePlaceLego,
  useSaveFurniture,
} from "../../api/firebase/legoLayout";
import { LegoItem } from "../../api/models/lego";
import { useOpenLego } from "../../hooks/useOpenLego";
import { Skeleton } from "../Skeleton";
import { LegoPlan } from "./LegoPlan";

export const LegoInventory = ({ items }: { items: LegoItem[] }) => {
  const furnitureQuery = useFirebaseFurniture();
  const saveFurniture = useSaveFurniture();
  const deleteFurniture = useDeleteFurniture();
  const placeLego = usePlaceLego();
  const openLego = useOpenLego();

  if (furnitureQuery.isLoading) return <Skeleton className="h-96 w-full" />;
  if (!furnitureQuery.data) {
    return <p role="alert">Impossible de charger les meubles. <button type="button" className="cursor-pointer text-app-primary underline" onClick={() => void furnitureQuery.refetch()}>Réessayer</button></p>;
  }

  return (
    <>
      {(saveFurniture.isError || deleteFurniture.isError || placeLego.isError) && (
        <p role="alert" className="text-app-danger">Le rangement n'a pas pu être enregistré. Réessayez.</p>
      )}
      <LegoPlan
        furniture={furnitureQuery.data}
        items={items.filter((item) => item.status === "built")}
        onSaveFurniture={saveFurniture.mutate}
        onDeleteFurniture={deleteFurniture.mutate}
        onPlace={(id, furniture, placement) => placeLego.mutate({ id, furniture, placement })}
        onOpen={openLego}
      />
    </>
  );
};
