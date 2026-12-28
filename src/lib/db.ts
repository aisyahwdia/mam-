import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type {
  ActivityLog,
  FoodArtKey,
  FoodCategory,
  JournalPayload,
  JournalRecord,
  MenuItem,
  SafeUser,
  SocialFeedItem,
  SocialUserProfile,
  UserRole,
  WishlistItem,
} from "./types";
import { getFoodArtDataUrl } from "./food-art";
import { getLevelProgress } from "./levels";
import { getSupabaseAdmin } from "./supabase";

interface StoredUser extends SafeUser {
  passwordHash: string;
}

interface FollowEdge {
  followerId: string;
  followingId: string;
  createdAt: string;
}

interface DatabaseState {
  users: StoredUser[];
  records: JournalRecord[];
  activityLogs: ActivityLog[];
  wishlist?: WishlistItem[];
  follows?: FollowEdge[];
}

export class ForbiddenError extends Error {
  constructor(message = "Akses ditolak") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export const EMPTY_DASHBOARD_STATS = {
  totalPlaces: 0,
  totalCities: 0,
  totalPhotos: 0,
  avgRating: 0,
  level: 1,
  badgeName: "Pencicip Pemula",
  nextLevelTarget: 10,
  levelMinPlaces: 0,
  levelProgressPct: 0,
  monthlyGoal: 10,
};

function isMissingAvatarColumnError(err: { message?: string } | null | undefined): boolean {
  const msg = (err?.message || "").toLowerCase();
  return msg.includes("avatar_url");
}

function isMissingFollowsTableError(err: { message?: string; code?: string } | null | undefined): boolean {
  const msg = (err?.message || "").toLowerCase();
  return err?.code === "42P01" || (msg.includes("follows") && (msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("could not find")));
}

function mapSupabaseUser(data: Record<string, unknown>): SafeUser {
  return {
    id: String(data.id),
    username: String(data.username),
    email: String(data.email),
    displayName: String(data.display_name),
    title: String(data.display_name),
    role: (data.role === "admin" ? "admin" : "user") as UserRole,
    avatarUrl: data.avatar_url ? String(data.avatar_url) : null,
    createdAt: String(data.created_at),
  };
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "mam-db.json");

function defaultArtForCategory(category: string): FoodArtKey {
  if (category === "Minuman") return "coffee";
  return "ramen";
}

function mapSupabaseRecord(row: Record<string, unknown>): JournalRecord {
  const payload = (row.payload_json || {}) as Partial<JournalPayload>;
  const category = String(row.category || "Makanan") as FoodCategory;
  const artKey = (payload.artKey || defaultArtForCategory(category)) as FoodArtKey;
  const rawPhotos = Array.isArray(payload.photos) ? payload.photos : [];
  const photos =
    rawPhotos.length > 0
      ? rawPhotos
      : [
          {
            id: `art-${String(row.id)}`,
            url: getFoodArtDataUrl(artKey),
            caption: String(row.title),
          },
        ];

  const rawMenuItems = Array.isArray(payload.menuItems)
    ? payload.menuItems
        .filter((m): m is MenuItem => Boolean(m && typeof m === "object" && "name" in m && String(m.name).trim()))
        .map((m, idx) => ({
          id: String(m.id || `m-${idx}`),
          name: String(m.name).trim(),
          price: String(m.price || "").trim(),
        }))
    : [];

  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    category,
    status: (row.status || "published") as JournalRecord["status"],
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    rating: Number(row.rating),
    payload: {
      area: payload.area || "",
      address: payload.address || "",
      city: payload.city || "",
      pricePerPortion: payload.pricePerPortion || "",
      note: payload.note || "",
      stats: payload.stats || { taste: Number(row.rating), ambience: 4.2, value: 4.4 },
      photos,
      menuItems: rawMenuItems,
      artKey,
      distanceLabel: payload.distanceLabel,
    },
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
  };
}

function mapSupabaseWishlist(row: Record<string, unknown>): WishlistItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    category: String(row.category || "Makanan") as FoodCategory,
    area: String(row.area || ""),
    note: String(row.note || ""),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    radiusMeters: Number(row.radius_meters ?? 500),
    visited: Boolean(row.visited),
    createdAt: String(row.created_at),
  };
}

function buildSeedState(): DatabaseState {
  return {
    users: [],
    records: [],
    activityLogs: [],
    wishlist: [],
    follows: [],
  };
}

function defaultWishlistSeed(): WishlistItem[] {
  return [];
}

let memoryDbFallback: DatabaseState | null = null;

function readDb(): DatabaseState {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const seed = buildSeedState();
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), "utf8");
      } catch {
        memoryDbFallback = seed;
      }
      return memoryDbFallback || seed;
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    return JSON.parse(raw) as DatabaseState;
  } catch {
    if (!memoryDbFallback) memoryDbFallback = buildSeedState();
    return memoryDbFallback;
  }
}

function writeDb(state: DatabaseState): void {
  memoryDbFallback = state;
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), "utf8");
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore cleanup error
    }
    // Read-only serverless filesystem fallback uses in-memory state
  }
}

export async function findUserByIdentifier(identifier: string): Promise<StoredUser | undefined> {
  const q = identifier.trim().toLowerCase();
  const sb = getSupabaseAdmin();
  if (sb) {
    const selectWithAvatar = "id, username, email, display_name, avatar_url, password_hash, role, created_at";
    const selectBase = "id, username, email, display_name, password_hash, role, created_at";

    let byEmail = await sb.from("users").select(selectWithAvatar).eq("email", q).limit(1).maybeSingle();
    if (isMissingAvatarColumnError(byEmail.error)) {
      byEmail = await sb.from("users").select(selectBase).eq("email", q).limit(1).maybeSingle();
    }

    let data = !byEmail.error ? (byEmail.data as Record<string, unknown> | null) : null;
    if (!data) {
      let byUsername = await sb.from("users").select(selectWithAvatar).eq("username", q).limit(1).maybeSingle();
      if (isMissingAvatarColumnError(byUsername.error)) {
        byUsername = await sb.from("users").select(selectBase).eq("username", q).limit(1).maybeSingle();
      }
      if (!byUsername.error) data = byUsername.data as Record<string, unknown> | null;
    }

    if (!data) return undefined;
    return {
      ...mapSupabaseUser(data),
      passwordHash: String(data.password_hash),
    };
  }

  const db = readDb();
  return db.users.find(
    (u) => u.email.toLowerCase() === q || u.username.toLowerCase() === q
  );
}

export async function getUserById(userId: string): Promise<SafeUser | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    let res = await sb
      .from("users")
      .select("id, username, email, display_name, avatar_url, role, created_at")
      .eq("id", userId)
      .maybeSingle();
    if (isMissingAvatarColumnError(res.error)) {
      res = await sb
        .from("users")
        .select("id, username, email, display_name, role, created_at")
        .eq("id", userId)
        .maybeSingle();
    }
    if (res.error || !res.data) return null;
    return mapSupabaseUser(res.data as Record<string, unknown>);
  }

  const db = readDb();
  const u = db.users.find((x) => x.id === userId);
  if (!u) return null;
  const { passwordHash: _pw, ...safe } = u;
  void _pw;
  return safe;
}

export async function updateUserProfile(
  userId: string,
  patch: { displayName?: string; avatarUrl?: string | null }
): Promise<SafeUser | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const payload: Record<string, unknown> = {};
    if (patch.displayName !== undefined) payload.display_name = patch.displayName;
    if (patch.avatarUrl !== undefined) payload.avatar_url = patch.avatarUrl;

    if (Object.keys(payload).length === 0) {
      return getUserById(userId);
    }

    const res = await sb
      .from("users")
      .update(payload)
      .eq("id", userId)
      .select("id, username, email, display_name, avatar_url, role, created_at")
      .maybeSingle();

    if (isMissingAvatarColumnError(res.error)) {
      throw new Error(
        "Kolom avatar_url belum ada di Supabase. Jalankan file db/migration_v2_social_avatar.sql di Supabase SQL Editor."
      );
    }
    if (res.error) throw new Error(res.error.message || "Gagal memperbarui profil");
    if (!res.data) return null;
    return mapSupabaseUser(res.data as Record<string, unknown>);
  }

  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  const next: StoredUser = {
    ...db.users[idx],
    displayName: patch.displayName ?? db.users[idx].displayName,
    title: patch.displayName ?? db.users[idx].title,
    avatarUrl: patch.avatarUrl !== undefined ? patch.avatarUrl : db.users[idx].avatarUrl ?? null,
  };
  db.users[idx] = next;
  writeDb(db);
  const { passwordHash: _pw, ...safe } = next;
  void _pw;
  return safe;
}

export async function createUser(input: {
  username: string;
  email: string;
  displayName: string;
  passwordHash: string;
  role?: UserRole;
}): Promise<SafeUser> {
  const role: UserRole = input.role ?? "user";
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("users")
      .insert({
        username: input.username,
        email: input.email.toLowerCase(),
        display_name: input.displayName,
        password_hash: input.passwordHash,
        role,
      })
      .select("id, username, email, display_name, role, created_at")
      .single();
    if (error || !data) {
      throw new Error(error?.message || "Gagal membuat akun di Supabase");
    }
    return {
      id: String(data.id),
      username: String(data.username),
      email: String(data.email),
      displayName: String(data.display_name),
      title: String(data.display_name),
      role: (data.role === "admin" ? "admin" : "user") as UserRole,
      createdAt: String(data.created_at),
    };
  }

  const db = readDb();
  const user: StoredUser = {
    id: crypto.randomUUID(),
    username: input.username,
    email: input.email.toLowerCase(),
    displayName: input.displayName,
    title: input.displayName,
    role,
    passwordHash: input.passwordHash,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  writeDb(db);
  const { passwordHash: _pw, ...safe } = user;
  void _pw;
  return safe;
}

export async function getDemoUser(): Promise<SafeUser | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from("users")
      .select("id, username, email, display_name, role, created_at")
      .limit(1)
      .maybeSingle();
    if (data) {
      return {
        id: String(data.id),
        username: String(data.username),
        email: String(data.email),
        displayName: String(data.display_name),
        title: String(data.display_name),
        role: (data.role === "admin" ? "admin" : "user") as UserRole,
        createdAt: String(data.created_at),
      };
    }
    return null;
  }

  const db = readDb();
  const u = db.users[0];
  if (!u) return null;
  const { passwordHash: _pw, ...safe } = u;
  void _pw;
  return safe;
}

export async function listJournals(opts?: {
  userId?: string;
  search?: string;
  category?: string;
  limit?: number;
  offset?: number;
}): Promise<JournalRecord[]> {
  const rawLimit = opts?.limit ?? 100;
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(500, Math.floor(rawLimit))) : 100;
  const rawOffset = opts?.offset ?? 0;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;

  const sb = getSupabaseAdmin();
  let items: JournalRecord[];

  if (sb) {
    let query = sb
      .from("records")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (opts?.userId) query = query.eq("user_id", opts.userId);
    if (opts?.category && opts.category !== "Semua") {
      query = query.eq("category", opts.category);
    }

    if (!opts?.search) {
      query = query.range(offset, offset + limit - 1);
    }

    const { data, error } = await query;
    if (error) throw error;
    items = (data || []).map((row) => mapSupabaseRecord(row as Record<string, unknown>));
  } else {
    const db = readDb();
    items = db.records.filter((r) => !r.deletedAt);
    if (opts?.userId) items = items.filter((r) => r.userId === opts.userId);
    if (opts?.category && opts.category !== "Semua") {
      items = items.filter((r) => r.category === opts.category);
    }
    items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  if (opts?.search) {
    const q = opts.search.trim().toLowerCase();
    items = items.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.payload.area.toLowerCase().includes(q) ||
        r.payload.note.toLowerCase().includes(q)
    );
    return items.slice(offset, offset + limit);
  }

  return sb ? items : items.slice(offset, offset + limit);
}

export async function getJournalById(id: string): Promise<JournalRecord | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("records")
      .select("*")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (error || !data) return null;
    return mapSupabaseRecord(data as Record<string, unknown>);
  }

  const db = readDb();
  return db.records.find((r) => r.id === id && !r.deletedAt) ?? null;
}

export async function createJournal(input: {
  userId: string;
  title: string;
  category: FoodCategory;
  status: "draft" | "published" | "archived";
  latitude: number;
  longitude: number;
  rating: number;
  area: string;
  address: string;
  city: string;
  pricePerPortion: string;
  note: string;
  stats: { taste: number; ambience: number; value: number };
  photos: { id: string; url: string; caption?: string }[];
  menuItems?: MenuItem[];
  artKey?: FoodArtKey;
}): Promise<JournalRecord> {
  const artKey = input.artKey || defaultArtForCategory(input.category);
  const payload: JournalPayload = {
    area: input.area || input.city || "",
    address: input.address || "",
    city: input.city || "",
    pricePerPortion: input.pricePerPortion || "",
    note: input.note,
    stats: input.stats,
    photos: input.photos,
    menuItems: (input.menuItems || []).filter((m) => m.name.trim().length > 0),
    artKey,
    distanceLabel: "Baru saja",
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("records")
      .insert({
        user_id: input.userId,
        title: input.title,
        category: input.category,
        status: input.status,
        latitude: input.latitude,
        longitude: input.longitude,
        rating: Number(input.rating.toFixed(1)),
        payload_json: payload,
      })
      .select("*")
      .single();
    if (error || !data) throw error || new Error("Failed to insert journal");

    await sb.from("activity_logs").insert({
      record_id: data.id,
      actor_id: input.userId,
      action_name: `Catat ulasan ${input.title}`,
    });

    return mapSupabaseRecord(data as Record<string, unknown>);
  }

  const db = readDb();
  const nowIso = new Date().toISOString();
  const photos =
    input.photos.length > 0
      ? input.photos
      : [{ id: crypto.randomUUID(), url: getFoodArtDataUrl(artKey), caption: input.title }];

  const record: JournalRecord = {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title,
    category: input.category,
    status: input.status,
    latitude: input.latitude,
    longitude: input.longitude,
    rating: Number(input.rating.toFixed(1)),
    payload: { ...payload, photos },
    createdAt: nowIso,
    updatedAt: nowIso,
    deletedAt: null,
  };

  db.records.unshift(record);
  db.activityLogs.unshift({
    id: crypto.randomUUID(),
    recordId: record.id,
    actorId: input.userId,
    actionName: `Catat ulasan ${record.title}`,
    createdAt: nowIso,
  });

  writeDb(db);
  return record;
}

export async function updateJournal(
  id: string,
  userId: string,
  patch: Partial<{
    title: string;
    category: FoodCategory;
    status: "draft" | "published" | "archived";
    latitude: number;
    longitude: number;
    rating: number;
    area: string;
    address: string;
    city: string;
    pricePerPortion: string;
    note: string;
    stats: { taste: number; ambience: number; value: number };
    photos: { id: string; url: string; caption?: string }[];
    menuItems: MenuItem[];
  }>,
  isAdmin = false
): Promise<JournalRecord | null> {
  const existing = await getJournalById(id);
  if (!existing) return null;
  if (!isAdmin && existing.userId !== userId) {
    throw new ForbiddenError("Anda tidak memiliki akses untuk mengubah ulasan ini.");
  }

  const nextPayload: JournalPayload = {
    ...existing.payload,
    area: patch.area ?? existing.payload.area,
    address: patch.address ?? existing.payload.address,
    city: patch.city ?? existing.payload.city,
    pricePerPortion: patch.pricePerPortion ?? existing.payload.pricePerPortion,
    note: patch.note ?? existing.payload.note,
    stats: patch.stats ?? existing.payload.stats,
    photos: patch.photos ?? existing.payload.photos,
    menuItems: patch.menuItems ?? existing.payload.menuItems ?? [],
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    let query = sb
      .from("records")
      .update({
        title: patch.title ?? existing.title,
        category: patch.category ?? existing.category,
        status: patch.status ?? existing.status,
        latitude: patch.latitude ?? existing.latitude,
        longitude: patch.longitude ?? existing.longitude,
        rating:
          patch.rating !== undefined ? Number(patch.rating.toFixed(1)) : existing.rating,
        payload_json: nextPayload,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (!isAdmin) {
      query = query.eq("user_id", userId);
    }

    const { data, error } = await query.select("*").single();
    if (error || !data) return null;

    await sb.from("activity_logs").insert({
      record_id: id,
      actor_id: userId,
      action_name: `Edit ulasan ${patch.title ?? existing.title}`,
    });

    return mapSupabaseRecord(data as Record<string, unknown>);
  }

  const db = readDb();
  const idx = db.records.findIndex((r) => r.id === id && !r.deletedAt);
  if (idx === -1) return null;
  const nowIso = new Date().toISOString();

  const updated: JournalRecord = {
    ...existing,
    title: patch.title ?? existing.title,
    category: patch.category ?? existing.category,
    status: patch.status ?? existing.status,
    latitude: patch.latitude ?? existing.latitude,
    longitude: patch.longitude ?? existing.longitude,
    rating:
      patch.rating !== undefined ? Number(patch.rating.toFixed(1)) : existing.rating,
    payload: nextPayload,
    updatedAt: nowIso,
  };

  db.records[idx] = updated;
  db.activityLogs.unshift({
    id: crypto.randomUUID(),
    recordId: updated.id,
    actorId: userId,
    actionName: `Edit ulasan ${updated.title}`,
    createdAt: nowIso,
  });
  writeDb(db);
  return updated;
}

export async function deleteJournal(
  id: string,
  userId: string,
  isAdmin = false
): Promise<boolean> {
  const existing = await getJournalById(id);
  if (!existing) return false;
  if (!isAdmin && existing.userId !== userId) {
    throw new ForbiddenError("Anda tidak memiliki akses untuk menghapus ulasan ini.");
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    let query = sb
      .from("records")
      .update({
        deleted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (!isAdmin) {
      query = query.eq("user_id", userId);
    }

    const { error } = await query;
    if (error) return false;

    await sb.from("activity_logs").insert({
      record_id: id,
      actor_id: userId,
      action_name: `Hapus ulasan ${existing.title}`,
    });
    return true;
  }

  const db = readDb();
  const idx = db.records.findIndex((r) => r.id === id && !r.deletedAt);
  if (idx === -1) return false;
  const nowIso = new Date().toISOString();
  db.records[idx] = { ...db.records[idx], deletedAt: nowIso, updatedAt: nowIso };
  db.activityLogs.unshift({
    id: crypto.randomUUID(),
    recordId: id,
    actorId: userId,
    actionName: `Hapus ulasan ${existing.title}`,
    createdAt: nowIso,
  });
  writeDb(db);
  return true;
}

export async function listActivityLogs(
  limit = 15,
  actorId?: string
): Promise<ActivityLog[]> {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.floor(limit))) : 15;
  const sb = getSupabaseAdmin();
  if (sb) {
    let query = sb
      .from("activity_logs")
      .select("id, record_id, actor_id, action_name, created_at")
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (actorId) {
      query = query.eq("actor_id", actorId);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data.map((row) => ({
      id: String(row.id),
      recordId: row.record_id ? String(row.record_id) : null,
      actorId: String(row.actor_id),
      actionName: String(row.action_name),
      createdAt: String(row.created_at),
    }));
  }

  const db = readDb();
  const filtered = actorId
    ? db.activityLogs.filter((l) => l.actorId === actorId)
    : db.activityLogs;
  return filtered.slice(0, safeLimit);
}

export async function getDashboardStats(userId?: string) {
  const items = await listJournals({ userId, limit: 500 });
  const cities = new Set(items.map((i) => i.payload.city || i.payload.area).filter(Boolean));
  const photoCount = items.reduce((acc, i) => acc + (i.payload.photos?.length || 1), 0);
  const avgRating =
    items.length > 0
      ? Number((items.reduce((acc, i) => acc + i.rating, 0) / items.length).toFixed(1))
      : 0;
  const lvl = getLevelProgress(items.length);
  return {
    totalPlaces: items.length,
    totalCities: cities.size,
    totalPhotos: photoCount,
    avgRating,
    level: lvl.level,
    badgeName: lvl.badgeName,
    nextLevelTarget: lvl.nextTarget,
    levelMinPlaces: lvl.currentMin,
    levelProgressPct: lvl.progressPct,
    monthlyGoal: lvl.nextTarget,
  };
}

export async function listWishlist(userId?: string): Promise<WishlistItem[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    let query = sb
      .from("wishlist_items")
      .select("*")
      .order("visited", { ascending: true })
      .order("created_at", { ascending: false });

    if (userId) {
      query = query.eq("user_id", userId);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data.map((row) => mapSupabaseWishlist(row as Record<string, unknown>));
  }

  const db = readDb();
  if (!db.wishlist) {
    db.wishlist = defaultWishlistSeed();
    writeDb(db);
  }
  const items = userId ? db.wishlist.filter((w) => w.userId === userId) : [...db.wishlist];
  return items.sort(
    (a, b) => Number(a.visited) - Number(b.visited) || b.createdAt.localeCompare(a.createdAt)
  );
}

export async function createWishlistItem(input: {
  userId: string;
  title: string;
  category: FoodCategory;
  area: string;
  note: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}): Promise<WishlistItem> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("wishlist_items")
      .insert({
        user_id: input.userId,
        title: input.title,
        category: input.category,
        area: input.area,
        note: input.note,
        latitude: input.latitude,
        longitude: input.longitude,
        radius_meters: input.radiusMeters,
        visited: false,
      })
      .select("*")
      .single();
    if (error || !data) throw error || new Error("Failed to insert wishlist item");

    await sb.from("activity_logs").insert({
      record_id: null,
      actor_id: input.userId,
      action_name: `Tambah wishlist ${input.title}`,
    });
    return mapSupabaseWishlist(data as Record<string, unknown>);
  }

  const db = readDb();
  if (!db.wishlist) db.wishlist = defaultWishlistSeed();
  const nowIso = new Date().toISOString();

  const item: WishlistItem = {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title,
    category: input.category,
    area: input.area,
    note: input.note,
    latitude: input.latitude,
    longitude: input.longitude,
    radiusMeters: input.radiusMeters,
    visited: false,
    createdAt: nowIso,
  };

  db.wishlist.unshift(item);
  db.activityLogs.unshift({
    id: crypto.randomUUID(),
    recordId: null,
    actorId: input.userId,
    actionName: `Tambah wishlist ${item.title}`,
    createdAt: nowIso,
  });
  writeDb(db);
  return item;
}

export async function updateWishlistItem(
  id: string,
  userId: string,
  patch: { visited?: boolean; radiusMeters?: number; note?: string },
  isAdmin = false
): Promise<WishlistItem | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: existing } = await sb
      .from("wishlist_items")
      .select("id, user_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return null;
    if (!isAdmin && String(existing.user_id) !== userId) {
      throw new ForbiddenError("Anda tidak memiliki akses untuk mengubah wishlist ini.");
    }

    const updatePayload: Record<string, unknown> = {};
    if (patch.visited !== undefined) updatePayload.visited = patch.visited;
    if (patch.radiusMeters !== undefined) updatePayload.radius_meters = patch.radiusMeters;
    if (patch.note !== undefined) updatePayload.note = patch.note;

    let query = sb.from("wishlist_items").update(updatePayload).eq("id", id);
    if (!isAdmin) {
      query = query.eq("user_id", userId);
    }

    const { data, error } = await query.select("*").maybeSingle();
    if (error || !data) return null;

    if (patch.visited !== undefined) {
      await sb.from("activity_logs").insert({
        record_id: null,
        actor_id: userId,
        action_name: patch.visited
          ? `Kunjungi wishlist ${String(data.title)}`
          : `Tandai belum dikunjungi ${String(data.title)}`,
      });
    }
    return mapSupabaseWishlist(data as Record<string, unknown>);
  }

  const db = readDb();
  if (!db.wishlist) db.wishlist = defaultWishlistSeed();
  const idx = db.wishlist.findIndex((w) => w.id === id);
  if (idx === -1) return null;
  if (!isAdmin && db.wishlist[idx].userId !== userId) {
    throw new ForbiddenError("Anda tidak memiliki akses untuk mengubah wishlist ini.");
  }

  const updated: WishlistItem = {
    ...db.wishlist[idx],
    visited: patch.visited ?? db.wishlist[idx].visited,
    radiusMeters: patch.radiusMeters ?? db.wishlist[idx].radiusMeters,
    note: patch.note ?? db.wishlist[idx].note,
  };
  db.wishlist[idx] = updated;

  if (patch.visited !== undefined) {
    db.activityLogs.unshift({
      id: crypto.randomUUID(),
      recordId: null,
      actorId: userId,
      actionName: updated.visited
        ? `Kunjungi wishlist ${updated.title}`
        : `Tandai belum dikunjungi ${updated.title}`,
      createdAt: new Date().toISOString(),
    });
  }
  writeDb(db);
  return updated;
}

export async function deleteWishlistItem(
  id: string,
  userId: string,
  isAdmin = false
): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: existing } = await sb
      .from("wishlist_items")
      .select("title, user_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return false;
    if (!isAdmin && String(existing.user_id) !== userId) {
      throw new ForbiddenError("Anda tidak memiliki akses untuk menghapus wishlist ini.");
    }

    let query = sb.from("wishlist_items").delete().eq("id", id);
    if (!isAdmin) {
      query = query.eq("user_id", userId);
    }

    const { error } = await query;
    if (error) return false;

    await sb.from("activity_logs").insert({
      record_id: null,
      actor_id: userId,
      action_name: `Hapus wishlist ${String(existing.title)}`,
    });
    return true;
  }

  const db = readDb();
  if (!db.wishlist) return false;
  const idx = db.wishlist.findIndex((w) => w.id === id);
  if (idx === -1) return false;
  if (!isAdmin && db.wishlist[idx].userId !== userId) {
    throw new ForbiddenError("Anda tidak memiliki akses untuk menghapus wishlist ini.");
  }
  const [removed] = db.wishlist.splice(idx, 1);
  db.activityLogs.unshift({
    id: crypto.randomUUID(),
    recordId: null,
    actorId: userId,
    actionName: `Hapus wishlist ${removed.title}`,
    createdAt: new Date().toISOString(),
  });
  writeDb(db);
  return true;
}

// ============================================================
// Social Hub (Follows, Mutuals, Search & Mutual Journal Feed)
// ============================================================

async function listAllUsersSafe(): Promise<SafeUser[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const withAvatar = await sb
      .from("users")
      .select("id, username, email, display_name, avatar_url, role, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (!withAvatar.error && withAvatar.data) {
      return withAvatar.data.map((r) => mapSupabaseUser(r as Record<string, unknown>));
    }
    if (isMissingAvatarColumnError(withAvatar.error)) {
      const baseRes = await sb
        .from("users")
        .select("id, username, email, display_name, role, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (baseRes.error || !baseRes.data) return [];
      return baseRes.data.map((r) => mapSupabaseUser(r as Record<string, unknown>));
    }
    return [];
  }
  const db = readDb();
  return db.users.map(({ passwordHash: _pw, ...safe }) => {
    void _pw;
    return safe;
  });
}

async function listFollowEdges(): Promise<FollowEdge[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const res = await sb
      .from("follows")
      .select("follower_id, following_id, created_at")
      .limit(5000);
    if (res.error) {
      if (isMissingFollowsTableError(res.error)) return [];
      return [];
    }
    return (res.data || []).map((r) => ({
      followerId: String(r.follower_id),
      followingId: String(r.following_id),
      createdAt: String(r.created_at),
    }));
  }
  const db = readDb();
  return db.follows || [];
}

async function countPlacesByUserIds(userIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (userIds.length === 0) return map;
  const sb = getSupabaseAdmin();
  if (sb) {
    const res = await sb
      .from("records")
      .select("user_id")
      .in("user_id", userIds)
      .is("deleted_at", null);
    if (!res.error && res.data) {
      for (const row of res.data) {
        const uid = String(row.user_id);
        map.set(uid, (map.get(uid) || 0) + 1);
      }
    }
    return map;
  }
  const db = readDb();
  const idSet = new Set(userIds);
  for (const r of db.records) {
    if (!r.deletedAt && idSet.has(r.userId)) {
      map.set(r.userId, (map.get(r.userId) || 0) + 1);
    }
  }
  return map;
}

function buildSocialProfile(
  target: SafeUser,
  viewerId: string,
  edges: FollowEdge[],
  placeCount: number
): SocialUserProfile {
  const followingIds = new Set(
    edges.filter((e) => e.followerId === target.id).map((e) => e.followingId)
  );
  const followerIds = new Set(
    edges.filter((e) => e.followingId === target.id).map((e) => e.followerId)
  );
  let mutualsCount = 0;
  for (const id of followingIds) {
    if (followerIds.has(id)) mutualsCount++;
  }
  const isFollowing = edges.some(
    (e) => e.followerId === viewerId && e.followingId === target.id
  );
  const isFollowedBy = edges.some(
    (e) => e.followerId === target.id && e.followingId === viewerId
  );
  const lvl = getLevelProgress(placeCount);

  return {
    id: target.id,
    username: target.username,
    displayName: target.displayName,
    avatarUrl: target.avatarUrl ?? null,
    totalPlaces: placeCount,
    level: lvl.level,
    badgeName: lvl.badgeName,
    followersCount: followerIds.size,
    followingCount: followingIds.size,
    mutualsCount,
    isFollowing,
    isFollowedBy,
    isMutual: isFollowing && isFollowedBy,
    isSelf: viewerId === target.id,
  };
}

export async function areMutuals(userAId: string, userBId: string): Promise<boolean> {
  if (!userAId || !userBId || userAId === userBId) return false;
  const sb = getSupabaseAdmin();
  if (sb) {
    const res = await sb
      .from("follows")
      .select("follower_id, following_id")
      .or(
        `and(follower_id.eq.${userAId},following_id.eq.${userBId}),and(follower_id.eq.${userBId},following_id.eq.${userAId})`
      );
    if (res.error || !res.data) return false;
    return res.data.length >= 2;
  }
  const db = readDb();
  const edges = db.follows || [];
  const aFollowsB = edges.some((e) => e.followerId === userAId && e.followingId === userBId);
  const bFollowsA = edges.some((e) => e.followerId === userBId && e.followingId === userAId);
  return aFollowsB && bFollowsA;
}

export async function followUser(
  followerId: string,
  followingId: string
): Promise<{ ok: boolean; isMutual: boolean }> {
  if (followerId === followingId) {
    throw new Error("Tidak bisa mengikuti akun sendiri.");
  }
  const target = await getUserById(followingId);
  if (!target) {
    throw new Error("Pengguna tidak ditemukan.");
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    const ins = await sb
      .from("follows")
      .upsert(
        { follower_id: followerId, following_id: followingId },
        { onConflict: "follower_id,following_id" }
      );
    if (ins.error) {
      if (isMissingFollowsTableError(ins.error)) {
        throw new Error(
          "Fitur Social Hub memerlukan migrasi tabel follows di Supabase (db/migration_v2_social_avatar.sql)."
        );
      }
      throw new Error(ins.error.message || "Gagal mengikuti pengguna.");
    }
    const mutual = await areMutuals(followerId, followingId);
    return { ok: true, isMutual: mutual };
  }

  const db = readDb();
  if (!db.follows) db.follows = [];
  if (!db.follows.some((e) => e.followerId === followerId && e.followingId === followingId)) {
    db.follows.push({ followerId, followingId, createdAt: new Date().toISOString() });
    writeDb(db);
  }
  const isMutual = db.follows.some(
    (e) => e.followerId === followingId && e.followingId === followerId
  );
  return { ok: true, isMutual };
}

export async function unfollowUser(followerId: string, followingId: string): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const res = await sb
      .from("follows")
      .delete()
      .eq("follower_id", followerId)
      .eq("following_id", followingId);
    if (res.error) {
      if (isMissingFollowsTableError(res.error)) {
        throw new Error(
          "Fitur Social Hub memerlukan migrasi tabel follows di Supabase (db/migration_v2_social_avatar.sql)."
        );
      }
      throw new Error(res.error.message || "Gagal berhenti mengikuti.");
    }
    return true;
  }

  const db = readDb();
  if (!db.follows) return true;
  db.follows = db.follows.filter(
    (e) => !(e.followerId === followerId && e.followingId === followingId)
  );
  writeDb(db);
  return true;
}

export async function searchUsersForSocial(
  viewerId: string,
  query: string
): Promise<SocialUserProfile[]> {
  const q = query.trim().toLowerCase();
  const [users, edges] = await Promise.all([listAllUsersSafe(), listFollowEdges()]);
  const filtered = users.filter((u) => {
    if (u.id === viewerId) return false;
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q)
    );
  });
  const sliced = filtered.slice(0, 30);
  const placeCounts = await countPlacesByUserIds(sliced.map((u) => u.id));
  return sliced.map((u) =>
    buildSocialProfile(u, viewerId, edges, placeCounts.get(u.id) || 0)
  );
}

export async function getSocialHubData(viewerId: string): Promise<{
  mutuals: SocialUserProfile[];
  pendingFollowers: SocialUserProfile[];
  followingOnly: SocialUserProfile[];
  feed: SocialFeedItem[];
}> {
  const [users, edges] = await Promise.all([listAllUsersSafe(), listFollowEdges()]);
  const placeCounts = await countPlacesByUserIds(users.map((u) => u.id));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const profiles = users
    .filter((u) => u.id !== viewerId)
    .map((u) => buildSocialProfile(u, viewerId, edges, placeCounts.get(u.id) || 0));

  const mutuals = profiles.filter((p) => p.isMutual);
  const pendingFollowers = profiles.filter((p) => p.isFollowedBy && !p.isFollowing);
  const followingOnly = profiles.filter((p) => p.isFollowing && !p.isFollowedBy);

  const mutualIds = mutuals.map((m) => m.id);
  let feed: SocialFeedItem[] = [];

  if (mutualIds.length > 0) {
    const sb = getSupabaseAdmin();
    let journals: JournalRecord[] = [];
    if (sb) {
      const res = await sb
        .from("records")
        .select("*")
        .in("user_id", mutualIds)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(40);
      if (!res.error && res.data) {
        journals = res.data.map((r) => mapSupabaseRecord(r as Record<string, unknown>));
      }
    } else {
      const db = readDb();
      const mSet = new Set(mutualIds);
      journals = db.records
        .filter((r) => !r.deletedAt && mSet.has(r.userId))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 40);
    }

    feed = journals
      .map((journal): SocialFeedItem | null => {
        const author = userMap.get(journal.userId);
        if (!author) return null;
        const lvl = getLevelProgress(placeCounts.get(author.id) || 0);
        return {
          journal,
          author: {
            id: author.id,
            username: author.username,
            displayName: author.displayName,
            avatarUrl: author.avatarUrl ?? null,
            level: lvl.level,
          },
        };
      })
      .filter((x): x is SocialFeedItem => x !== null);
  }

  return { mutuals, pendingFollowers, followingOnly, feed };
}

export async function getMutualProfileByUsername(
  viewerId: string,
  username: string
): Promise<{ profile: SocialUserProfile; journals: JournalRecord[] } | null> {
  const q = username.trim().toLowerCase();
  const [users, edges] = await Promise.all([listAllUsersSafe(), listFollowEdges()]);
  const target = users.find((u) => u.username.toLowerCase() === q);
  if (!target) return null;

  const placeCounts = await countPlacesByUserIds([target.id]);
  const profile = buildSocialProfile(
    target,
    viewerId,
    edges,
    placeCounts.get(target.id) || 0
  );

  const canViewJournals = profile.isSelf || profile.isMutual;
  const journals = canViewJournals
    ? await listJournals({ userId: target.id, limit: 100 })
    : [];

  return { profile, journals };
}
