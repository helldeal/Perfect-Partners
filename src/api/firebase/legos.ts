import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { onValue, ref } from "firebase/database";
import { useEffect } from "react";
import { db } from "../../firebase/firebase";
import { LegoChanges, LegoItem } from "../models/lego";
import { firebaseFetch } from "./rest";

const toList = (data: Record<string, LegoItem> | null) =>
  data ? Object.entries(data).map(([id, item]) => ({ ...item, id })) : [];

const legoUrl = (id: string) =>
  `${import.meta.env.VITE_FIREBASE_DB_URL}/legos/${encodeURIComponent(id)}.json`;

export const useFirebaseLegos = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["firebaseLegos"],
    queryFn: async () => {
      const response = await firebaseFetch(
        `${import.meta.env.VITE_FIREBASE_DB_URL}/legos.json`
      );
      return toList((await response.json()) as Record<string, LegoItem> | null);
    },
    staleTime: Infinity,
  });

  useEffect(
    () =>
      onValue(ref(db, "legos"), (snapshot) => {
        queryClient.setQueryData(["firebaseLegos"], toList(snapshot.val()));
      }),
    [queryClient]
  );

  return query;
};

// PATCH crée l'entrée si elle n'existe pas encore.
export const useSaveLego = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, changes }: { id: string; changes: LegoChanges }) => {
      const now = Date.now();
      await firebaseFetch(legoUrl(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...changes, userUpdatedAt: now, updatedAt: now }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["firebaseLegos"] }),
  });
};

export const useDeleteLego = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await firebaseFetch(legoUrl(id), { method: "DELETE" });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["firebaseLegos"] }),
  });
};
