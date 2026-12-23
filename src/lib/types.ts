export type UserRole = "admin" | "user";
export type RecordStatus = "draft" | "published" | "archived";

export type FoodCategory =
  | "Bakso & Mie"
  | "Kopi"
  | "Dessert"
  | "Lokal"
  | "Street Food";

export const FOOD_CATEGORIES: FoodCategory[] = [
  "Bakso & Mie",
  "Kopi",
  "Dessert",
  "Lokal",
  "Street Food",
];

export type FoodArtKey =
  | "ramen"
  | "coffee"
  | "bakery"
  | "satay"
  | "burger"
  | "gelato";

export interface JournalPhoto {
  id: string;
  url: string;
  caption?: string;
}

export interface JournalStats {
  taste: number;
  ambience: number;
  value: number;
}

export interface JournalPayload {
  area: string;
  address: string;
  city: string;
  pricePerPortion: string;
  note: string;
  stats: JournalStats;
  photos: JournalPhoto[];
  artKey?: FoodArtKey;
  distanceLabel?: string;
}

export interface JournalRecord {
  id: string;
  userId: string;
  title: string;
  category: FoodCategory;
  status: RecordStatus;
  latitude: number;
  longitude: number;
  rating: number;
  payload: JournalPayload;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  pendingSync?: boolean;
}

export interface ActivityLog {
  id: string;
  recordId: string | null;
  actorId: string;
  actionName: string;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  title: string;
  role: UserRole;
  createdAt: string;
}

export interface MapClusterFeature {
  id: string;
  isCluster: boolean;
  count: number;
  latitude: number;
  longitude: number;
  previewPhoto: string;
  previewArtKey?: FoodArtKey;
  title: string;
  rating?: number;
  category?: FoodCategory;
  note?: string;
  area?: string;
  recordIds: string[];
  expansionZoom?: number;
}

export interface WishlistItem {
  id: string;
  userId: string;
  title: string;
  category: FoodCategory;
  area: string;
  note: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  visited: boolean;
  createdAt: string;
}
