export type LegoStatus = "wishlist" | "stock" | "built";

export interface LegoEntry {
  id: string;
  source: "official" | "moc";
  name: string;
  setNum?: string;
  year?: number;
  parts?: number;
  image?: string;
  url?: string;
  designer?: string;
}

// Dimensions en unités du plan (largeur totale : 1000).
export interface LegoPlacement {
  x: number;
  y: number;
  size: number;
  z: number;
}

export interface LegoFurniture {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LegoItem extends LegoEntry {
  status: LegoStatus;
  furniture?: string;
  placement?: LegoPlacement;
  userUpdatedAt: number;
  updatedAt: number;
}

// `null` supprime le champ dans Firebase.
export type LegoChanges = {
  [K in keyof LegoItem]?: LegoItem[K] | null;
};

export interface LegoModal {
  lego: LegoEntry;
}
