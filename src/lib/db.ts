import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type {
  ActivityLog,
  FoodArtKey,
  FoodCategory,
  JournalPayload,
  JournalRecord,
  SafeUser,
  UserRole,
  WishlistItem,
} from "./types";
import { getFoodArtDataUrl } from "./food-art";
import { getSupabaseAdmin } from "./supabase";

interface StoredUser extends SafeUser {
  passwordHash: string;
}

interface DatabaseState {
  users: StoredUser[];
  records: JournalRecord[];
  activityLogs: ActivityLog[];
  wishlist?: WishlistItem[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "mam-db.json");

function defaultArtForCategory(category: string): FoodArtKey {
  if (category === "Kopi") return "coffee";
  if (category === "Dessert") return "bakery";
  if (category === "Street Food") return "satay";
  if (category === "Lokal") return "burger";
  return "ramen";
}

function mapSupabaseRecord(row: Record<string, unknown>): JournalRecord {
  const payload = (row.payload_json || {}) as Partial<JournalPayload>;
  const category = String(row.category || "Bakso & Mie") as FoodCategory;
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
      area: payload.area || "Jakarta",
      address: payload.address || "",
      city: payload.city || "Jakarta Selatan",
      pricePerPortion: payload.pricePerPortion || "Rp 0",
      note: payload.note || "",
      stats: payload.stats || { taste: Number(row.rating), ambience: 4.2, value: 4.4 },
      photos,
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
    category: String(row.category || "Bakso & Mie") as FoodCategory,
    area: String(row.area || "Jakarta"),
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
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Read-only serverless filesystem fallback uses in-memory state
  }
}

export async function findUserByIdentifier(identifier: string): Promise<StoredUser | undefined> {
  const q = identifier.trim().toLowerCase();
  const sb = getSupabaseAdmin();
  if (sb) {
    const safeQ = q.replace(/[,()]/g, "");
    const { data, error } = await sb
      .from("users")
      .select("id, username, email, display_name, password_hash, role, created_at")
      .or(`email.eq.${safeQ},username.eq.${safeQ}`)
      .limit(1)
      .maybeSingle();
    if (error || !data) return undefined;
    return {
      id: String(data.id),
      username: String(data.username),
      email: String(data.email),
      displayName: String(data.display_name),
      title: String(data.display_name),
      role: (data.role === "admin" ? "admin" : "user") as UserRole,
      passwordHash: String(data.password_hash),
      createdAt: String(data.created_at),
    };
  }

  const db = readDb();
  return db.users.find(
    (u) => u.email.toLowerCase() === q || u.username.toLowerCase() === q
  );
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
}): Promise<JournalRecord[]> {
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
  }

  return items;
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
  artKey?: FoodArtKey;
}): Promise<JournalRecord> {
  const artKey = input.artKey || defaultArtForCategory(input.category);
  const payload: JournalPayload = {
    area: input.area || input.city,
    address: input.address || input.area,
    city: input.city || "Jakarta Selatan",
    pricePerPortion: input.pricePerPortion || "Rp 0",
    note: input.note,
    stats: input.stats,
    photos: input.photos,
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
  }>
): Promise<JournalRecord | null> {
  const existing = await getJournalById(id);
  if (!existing) return null;

  const nextPayload: JournalPayload = {
    ...existing.payload,
    area: patch.area ?? existing.payload.area,
    address: patch.address ?? existing.payload.address,
    city: patch.city ?? existing.payload.city,
    pricePerPortion: patch.pricePerPortion ?? existing.payload.pricePerPortion,
    note: patch.note ?? existing.payload.note,
    stats: patch.stats ?? existing.payload.stats,
    photos: patch.photos ?? existing.payload.photos,
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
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
      .eq("id", id)
      .select("*")
      .single();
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

export async function deleteJournal(id: string, userId: string): Promise<boolean> {
  const existing = await getJournalById(id);
  if (!existing) return false;

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb
      .from("records")
      .update({
        deleted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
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

export async function listActivityLogs(limit = 15): Promise<ActivityLog[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("activity_logs")
      .select("id, record_id, actor_id, action_name, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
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
  return db.activityLogs.slice(0, limit);
}

export async function getDashboardStats() {
  const items = await listJournals();
  const cities = new Set(items.map((i) => i.payload.city || i.payload.area));
  const photoCount = items.reduce((acc, i) => acc + (i.payload.photos?.length || 1), 0);
  const avgRating =
    items.length > 0
      ? Number((items.reduce((acc, i) => acc + i.rating, 0) / items.length).toFixed(1))
      : 0;
  return {
    totalPlaces: items.length,
    totalCities: cities.size,
    totalPhotos: photoCount,
    avgRating,
    level: Math.max(1, Math.floor(items.length / 2) + 1),
    monthlyGoal: 20,
  };
}

export async function listWishlist(): Promise<WishlistItem[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("wishlist_items")
      .select("*")
      .order("visited", { ascending: true })
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data.map((row) => mapSupabaseWishlist(row as Record<string, unknown>));
  }

  const db = readDb();
  if (!db.wishlist) {
    db.wishlist = defaultWishlistSeed();
    writeDb(db);
  }
  return [...db.wishlist].sort(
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
  patch: { visited?: boolean; radiusMeters?: number; note?: string }
): Promise<WishlistItem | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const updatePayload: Record<string, unknown> = {};
    if (patch.visited !== undefined) updatePayload.visited = patch.visited;
    if (patch.radiusMeters !== undefined) updatePayload.radius_meters = patch.radiusMeters;
    if (patch.note !== undefined) updatePayload.note = patch.note;

    const { data, error } = await sb
      .from("wishlist_items")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .maybeSingle();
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

export async function deleteWishlistItem(id: string, userId: string): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data: existing } = await sb
      .from("wishlist_items")
      .select("title")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return false;

    const { error } = await sb.from("wishlist_items").delete().eq("id", id);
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
