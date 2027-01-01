import { LegoFurniture, LegoItem, LegoPlacement } from "../api/models/lego";

export const PLAN_WIDTH = 1000;
export const HEADER_HEIGHT = 36;
export const SET_RATIO = 0.8;
const DEFAULT_SET_SIZE = 110;
const GAP = 10;

export const clamp = (value: number, min: number, max: number) =>
  Math.round(Math.min(Math.max(value, min), Math.max(min, max)));

export const fitFurniture = (furniture: LegoFurniture): LegoFurniture => {
  const width = clamp(furniture.width, 150, PLAN_WIDTH);
  const height = clamp(furniture.height, 120, 1200);
  return {
    ...furniture,
    width,
    height,
    x: clamp(furniture.x, 0, PLAN_WIDTH - width),
    y: clamp(furniture.y, 0, 5000),
  };
};

// Garde un set à l'intérieur de son meuble. `ratio` = hauteur / largeur de son image.
export const fitPlacement = (placement: LegoPlacement, furniture: LegoFurniture, ratio = SET_RATIO): LegoPlacement => {
  const bodyHeight = furniture.height - HEADER_HEIGHT;
  const maxSize = Math.min(furniture.width, bodyHeight / ratio);
  const size = clamp(placement.size, Math.min(50, maxSize), maxSize);
  return {
    ...placement,
    size,
    x: clamp(placement.x, 0, furniture.width - size),
    y: clamp(placement.y, 0, bodyHeight - size * ratio),
  };
};

// Les images hautes sont réduites en largeur pour ne pas dépasser la hauteur par défaut.
export const defaultSetSize = (ratio: number) =>
  Math.round(DEFAULT_SET_SIZE * Math.min(1, SET_RATIO / ratio));

export const getPlacements = (
  items: LegoItem[],
  furniture: LegoFurniture,
  ratioOf: (item: LegoItem) => number
) => {
  const columns = Math.max(1, Math.floor((furniture.width - GAP) / (DEFAULT_SET_SIZE + GAP)));
  let unplaced = 0;
  return items
    .filter((item) => item.furniture === furniture.id)
    .map((item) => {
      const ratio = ratioOf(item);
      let placement = item.placement;
      if (!placement) {
        const index = unplaced++;
        placement = {
          x: GAP + (index % columns) * (DEFAULT_SET_SIZE + GAP),
          y: GAP + Math.floor(index / columns) * (DEFAULT_SET_SIZE * SET_RATIO + GAP),
          size: defaultSetSize(ratio),
          z: 0,
        };
      }
      return { item, ratio, placement: fitPlacement(placement, furniture, ratio) };
    });
};

export const createFurniture = (name: string, existing: LegoFurniture[]): LegoFurniture => {
  const width = 310;
  const height = 240;
  const overlaps = (x: number, y: number) =>
    existing.some((other) =>
      x < other.x + other.width && x + width > other.x && y < other.y + other.height && y + height > other.y
    );
  let x = 20;
  let y = 20;
  while (overlaps(x, y)) {
    x += 20;
    if (x + width > PLAN_WIDTH) {
      x = 20;
      y += 20;
    }
  }
  return { id: `meuble-${Date.now().toString(36)}`, name, x, y, width, height };
};
