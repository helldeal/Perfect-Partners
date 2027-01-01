import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { onValue, ref } from "firebase/database";
import { useEffect } from "react";
import { db } from "../../firebase/firebase";
import { LegoFurniture, LegoItem, LegoPlacement } from "../models/lego";
import { firebaseFetch } from "./rest";

const baseUrl = () => import.meta.env.VITE_FIREBASE_DB_URL;

const toList = (data: Record<string, LegoFurniture> | null) =>
  data ? Object.entries(data).map(([id, furniture]) => ({ ...furniture, id })) : [];

export const useFirebaseFurniture = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["firebaseLegoFurniture"],
    queryFn: async () => {
      const response = await firebaseFetch(`${baseUrl()}/legoFurniture.json`);
      return toList((await response.json()) as Record<string, LegoFurniture> | null);
    },
    staleTime: Infinity,
  });

  useEffect(
    () =>
      onValue(ref(db, "legoFurniture"), (snapshot) => {
        queryClient.setQueryData(["firebaseLegoFurniture"], toList(snapshot.val()));
      }),
    [queryClient]
  );

  return query;
};

// Les mutations du plan mettent le cache à jour tout de suite pour éviter les sauts après un dépôt.
const useOptimisticMutation = <Variables, Data>(
  queryKey: string,
  mutationFn: (variables: Variables) => Promise<unknown>,
  update: (data: Data[], variables: Variables) => Data[]
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onMutate: async (variables: Variables) => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
      queryClient.setQueryData<Data[]>([queryKey], (data) => data && update(data, variables));
    },
    onError: () => queryClient.invalidateQueries({ queryKey: [queryKey] }),
  });
};

export const useSaveFurniture = () =>
  useOptimisticMutation<LegoFurniture, LegoFurniture>(
    "firebaseLegoFurniture",
    (furniture) =>
      firebaseFetch(`${baseUrl()}/legoFurniture/${encodeURIComponent(furniture.id)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(furniture),
      }),
    (list, furniture) => [...list.filter((item) => item.id !== furniture.id), furniture]
  );

export const useDeleteFurniture = () =>
  useOptimisticMutation<string, LegoFurniture>(
    "firebaseLegoFurniture",
    (id) =>
      firebaseFetch(`${baseUrl()}/legoFurniture/${encodeURIComponent(id)}.json`, { method: "DELETE" }),
    (list, id) => list.filter((item) => item.id !== id)
  );

type Placement = { id: string; furniture: string | null; placement: LegoPlacement | null };

// Ne modifie pas `userUpdatedAt` : ranger un set ne change pas son ordre dans la collection.
export const usePlaceLego = () =>
  useOptimisticMutation<Placement, LegoItem>(
    "firebaseLegos",
    ({ id, furniture, placement }) =>
      firebaseFetch(`${baseUrl()}/legos/${encodeURIComponent(id)}.json`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ furniture, placement, updatedAt: Date.now() }),
      }),
    (list, { id, furniture, placement }) =>
      list.map((item) =>
        item.id === id ? { ...item, furniture: furniture ?? undefined, placement: placement ?? undefined } : item
      )
  );
