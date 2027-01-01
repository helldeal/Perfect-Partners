import { LegoEntry, LegoStatus } from "../api/models/lego";

export const legoStatusLabels: Record<LegoStatus, string> = {
  wishlist: "Wishlist",
  stock: "En stock",
  built: "Construit",
};

export const toLegoEntry = ({
  id, source, name, setNum, year, parts, image, url, designer,
}: LegoEntry): LegoEntry => ({
  id, source, name, setNum, year, parts, image, url, designer,
});

// Firebase interdit . # $ [ ] / dans les clés.
export const toLegoId = (reference: string) => reference.replace(/[.#$[\]/]/g, "_");

export const safeHttpUrl = (value: string) => {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
};

export const parseMocUrl = (value: string) => {
  const href = safeHttpUrl(value);
  if (!href) return null;
  const url = new URL(href);
  if (!/^(www\.)?rebrickable\.com$/.test(url.hostname)) return null;
  const [section, reference, designer, slug] = url.pathname.split("/").filter(Boolean);
  if (section !== "mocs" || !/^MOC-\d+$/i.test(reference ?? "")) return null;
  const words = slug?.replace(/-/g, " ").trim();
  return {
    setNum: reference.toUpperCase(),
    designer: designer ? decodeURIComponent(designer) : undefined,
    name: words ? words.charAt(0).toUpperCase() + words.slice(1) : undefined,
  };
};

// Les sets du thème dont le nombre de pièces est le plus proche.
export const getSimilarSets = (themeSets: LegoEntry[], lego: LegoEntry, limit = 10) => {
  const distance = (set: LegoEntry) => Math.abs((set.parts ?? 0) - (lego.parts ?? 0));
  return themeSets
    .filter((set) => set.id !== lego.id)
    .sort((a, b) => distance(a) - distance(b) || (b.year ?? 0) - (a.year ?? 0))
    .slice(0, limit);
};

