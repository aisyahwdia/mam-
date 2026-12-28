export type UserRole = "admin" | "user";
export type RecordStatus = "draft" | "published" | "archived";

export type FoodCategory = "Makanan" | "Minuman";

export const FOOD_CATEGORIES: FoodCategory[] = ["Makanan", "Minuman"];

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

export interface MenuItem {
  id: string;
  name: string;
  price: string;
}

export interface JournalPayload {
  area: string;
  address: string;
  city: string;
  pricePerPortion: string;
  note: string;
  stats: JournalStats;
  photos: JournalPhoto[];
  menuItems?: MenuItem[];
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
  avatarUrl?: string | null;
  createdAt: string;
}

export interface SocialUserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  totalPlaces: number;
  level: number;
  badgeName: string;
  followersCount: number;
  followingCount: number;
  mutualsCount: number;
  isFollowing: boolean;
  isFollowedBy: boolean;
  isMutual: boolean;
  isSelf: boolean;
}

export interface SocialFeedItem {
  journal: JournalRecord;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    level: number;
  };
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
