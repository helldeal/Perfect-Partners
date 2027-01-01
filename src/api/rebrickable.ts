import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { LegoEntry } from "./models/lego";
import { toLegoId } from "../utils/lego";

interface RebrickableSet {
  set_num: string;
  name: string;
  year: number;
  theme_id: number;
  num_parts: number;
  set_img_url: string | null;
  set_url: string;
}

interface RebrickableTheme {
  name: string;
  parent_id: number | null;
}

interface RebrickablePage<T> {
  next: string | null;
  results: T[];
}

const toEntry = (set: RebrickableSet): LegoEntry => ({
  id: toLegoId(set.set_num),
  source: "official",
  setNum: set.set_num,
  name: set.name,
  year: set.year,
  parts: set.num_parts,
  image: set.set_img_url ?? undefined,
  url: set.set_url,
});

// L'API tolère environ une requête par seconde.
let queue = Promise.resolve();
let lastRequest = 0;

const waitForSlot = (signal: AbortSignal) => {
  queue = queue.then(async () => {
    if (signal.aborted) return;
    const wait = lastRequest + 1000 - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastRequest = Date.now();
  });
  return queue;
};

const rebrickableGet = async <T>(
  path: string,
  signal: AbortSignal,
  params: Record<string, string> = {}
) => {
  const key = import.meta.env.VITE_REBRICKABLE_API_KEY;
  if (!key) throw new Error("La clé Rebrickable n'est pas configurée.");
  await waitForSlot(signal);
  signal.throwIfAborted();
  const response = await fetch(
    `https://rebrickable.com/api/v3/lego/${path}?${new URLSearchParams(params)}`,
    { headers: { Authorization: `key ${key}` }, signal }
  );
  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("Rebrickable reçoit trop de requêtes. Patientez quelques secondes.");
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error("La clé Rebrickable est refusée.");
    }
    throw new Error(`Impossible de charger les données Lego (${response.status}).`);
  }
  return (await response.json()) as T;
};

export const useSearchLegoSets = (query: string) =>
  useInfiniteQuery({
    queryKey: ["searchLegoSets", query],
    queryFn: async ({ pageParam, signal }) => {
      const data = await rebrickableGet<RebrickablePage<RebrickableSet>>("sets/", signal, {
        search: query,
        page: String(pageParam),
        page_size: "48",
        min_parts: "1",
        ordering: "-year",
      });
      return { sets: data.results.map(toEntry), hasNext: Boolean(data.next) };
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.hasNext ? lastPageParam + 1 : undefined,
    enabled: query.length > 0,
    staleTime: Infinity,
    retry: false,
  });

export const useLegoSetTheme = (setNum: string) =>
  useQuery({
    queryKey: ["legoSetTheme", setNum],
    queryFn: async ({ signal }) => {
      const set = await rebrickableGet<RebrickableSet>(`sets/${encodeURIComponent(setNum)}/`, signal);
      const theme = await rebrickableGet<RebrickableTheme>(`themes/${set.theme_id}/`, signal);
      const parent = theme.parent_id
        ? await rebrickableGet<RebrickableTheme>(`themes/${theme.parent_id}/`, signal)
        : null;
      return { id: set.theme_id, name: parent ? `${parent.name} › ${theme.name}` : theme.name };
    },
    staleTime: Infinity,
    retry: false,
  });

export const useLegoMinifigCount = (setNum: string) =>
  useQuery({
    queryKey: ["legoMinifigCount", setNum],
    queryFn: async ({ signal }) => {
      const data = await rebrickableGet<RebrickablePage<{ quantity: number }>>(
        `sets/${encodeURIComponent(setNum)}/minifigs/`,
        signal,
        { page_size: "1000" }
      );
      return data.results.reduce((total, minifig) => total + minifig.quantity, 0);
    },
    staleTime: Infinity,
    retry: false,
  });

export const useLegoThemeSets = (themeId: number | undefined) =>
  useQuery({
    queryKey: ["legoThemeSets", themeId],
    queryFn: async ({ signal }) => {
      const data = await rebrickableGet<RebrickablePage<RebrickableSet>>("sets/", signal, {
        theme_id: String(themeId),
        page_size: "1000",
        min_parts: "1",
      });
      return data.results.map(toEntry);
    },
    enabled: themeId !== undefined,
    staleTime: Infinity,
    retry: false,
  });
