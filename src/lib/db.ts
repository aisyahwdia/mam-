import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { ActivityLog, FoodCategory, JournalRecord, SafeUser, UserRole } from "./types";
import { getFoodArtDataUrl } from "./food-art";

interface StoredUser extends SafeUser {
  passwordHash: string;
}

interface DatabaseState {
  users: StoredUser[];
  records: JournalRecord[];
  activityLogs: ActivityLog[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "mam-db.json");

const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";

function buildSeedState(): DatabaseState {
  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 86400_000).toISOString();

  const demoUser: StoredUser = {
    id: DEMO_USER_ID,
    username: "penjelajahmie",
    email: "demo@mam.id",
    displayName: "Penjelajah Mie",
    title: "Penjelajah Mie",
    role: "admin" as UserRole,
    passwordHash: bcrypt.hashSync("mam12345", 10),
    createdAt: daysAgo(60),
  };

  const seedRecords: JournalRecord[] = [
    {
      id: "10000000-0000-4000-8000-000000000001",
      userId: DEMO_USER_ID,
      title: "Ramen Ya! Kemang",
      category: "Bakso & Mie",
      status: "published",
      latitude: -6.2615,
      longitude: 106.8131,
      rating: 4.8,
      payload: {
        area: "Kemang",
        address: "Jl. Kemang Raya No. 18, Jakarta Selatan",
        city: "Jakarta Selatan",
        pricePerPortion: "Rp 48.000",
        note: "Kuah kaldu ayamnya super kental & gurih. Mi-nya kenyal pas! Wajib tambah telur ajitama dan chili oil 2 sendok.",
        stats: { taste: 4.9, ambience: 4.4, value: 4.7 },
        artKey: "ramen",
        distanceLabel: "1.2 km",
        photos: [
          { id: "p-1a", url: getFoodArtDataUrl("ramen"), caption: "Legendary Chicken Ramen" },
          { id: "p-1b", url: getFoodArtDataUrl("satay"), caption: "Yakitori pendamping" },
          { id: "p-1c", url: getFoodArtDataUrl("coffee"), caption: "Ocha dingin" },
        ],
      },
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
      deletedAt: null,
    },
    {
      id: "10000000-0000-4000-8000-000000000002",
      userId: DEMO_USER_ID,
      title: "Kopi Tuku Cipete",
      category: "Kopi",
      status: "published",
      latitude: -6.2784,
      longitude: 106.8087,
      rating: 4.5,
      payload: {
        area: "Cipete",
        address: "Jl. Cipete Raya No. 7, Jakarta Selatan",
        city: "Jakarta Selatan",
        pricePerPortion: "Rp 20.000",
        note: "Es kopi susu tetangga tetap paling juara buat temen kerja sore-sore. Gula arennya pas nggak bikin eneg.",
        stats: { taste: 4.7, ambience: 4.1, value: 4.9 },
        artKey: "coffee",
        distanceLabel: "2.4 km",
        photos: [
          { id: "p-2a", url: getFoodArtDataUrl("coffee"), caption: "Es Kopi Susu Tetangga" },
          { id: "p-2b", url: getFoodArtDataUrl("bakery"), caption: "Donat kampung" },
        ],
      },
      createdAt: daysAgo(5),
      updatedAt: daysAgo(4),
      deletedAt: null,
    },
    {
      id: "10000000-0000-4000-8000-000000000003",
      userId: DEMO_USER_ID,
      title: "Croissant Senja",
      category: "Dessert",
      status: "published",
      latitude: -6.2442,
      longitude: 106.7982,
      rating: 4.9,
      payload: {
        area: "Blok M",
        address: "Jl. Melawai Raya No. 24, Blok M",
        city: "Jakarta Selatan",
        pricePerPortion: "Rp 36.000",
        note: "Flaky banget pas keluar dari oven! Butter-nya wangi sampai luar toko, lapisan dalamnya super lembut.",
        stats: { taste: 5.0, ambience: 4.8, value: 4.5 },
        artKey: "bakery",
        distanceLabel: "3.1 km",
        photos: [
          { id: "p-3a", url: getFoodArtDataUrl("bakery"), caption: "Butter Croissant hangat" },
        ],
      },
      createdAt: daysAgo(8),
      updatedAt: daysAgo(8),
      deletedAt: null,
    },
    {
      id: "10000000-0000-4000-8000-000000000004",
      userId: DEMO_USER_ID,
      title: "Sate Taichan Senayan",
      category: "Street Food",
      status: "published",
      latitude: -6.2248,
      longitude: 106.7999,
      rating: 4.3,
      payload: {
        area: "Senayan",
        address: "Jl. Asia Afrika, Senayan",
        city: "Jakarta Pusat",
        pricePerPortion: "Rp 32.000",
        note: "Sambalnya pedas nampol tapi selalu bikin balik malam-malam. Daging ayamnya empuk dan smokey.",
        stats: { taste: 4.5, ambience: 4.0, value: 4.6 },
        artKey: "satay",
        distanceLabel: "4.0 km",
        photos: [
          { id: "p-4a", url: getFoodArtDataUrl("satay"), caption: "Taichan 10 tusuk" },
        ],
      },
      createdAt: daysAgo(11),
      updatedAt: daysAgo(11),
      deletedAt: null,
    },
    {
      id: "10000000-0000-4000-8000-000000000005",
      userId: DEMO_USER_ID,
      title: "Stack Burger Gunawarman",
      category: "Lokal",
      status: "published",
      latitude: -6.2356,
      longitude: 106.8091,
      rating: 4.6,
      payload: {
        area: "Senopati",
        address: "Jl. Gunawarman No. 41, Jakarta Selatan",
        city: "Jakarta Selatan",
        pricePerPortion: "Rp 75.000",
        note: "Patty juicy + brioche bun super lembut! Saus garlic-nya cocok banget sama kentang goreng renyah.",
        stats: { taste: 4.7, ambience: 4.6, value: 4.2 },
        artKey: "burger",
        distanceLabel: "2.9 km",
        photos: [
          { id: "p-5a", url: getFoodArtDataUrl("burger"), caption: "Double Cheeseburger" },
        ],
      },
      createdAt: daysAgo(14),
      updatedAt: daysAgo(14),
      deletedAt: null,
    },
    {
      id: "10000000-0000-4000-8000-000000000006",
      userId: DEMO_USER_ID,
      title: "Gelato Artisan Menteng",
      category: "Dessert",
      status: "published",
      latitude: -6.2626,
      longitude: 106.8148,
      rating: 4.9,
      payload: {
        area: "Kemang",
        address: "Jl. Kemang Selatan No. 12, Jakarta Selatan",
        city: "Jakarta Selatan",
        pricePerPortion: "Rp 42.000",
        note: "Pistachio-nya creamy parah, wajib coba dipaduin sama dark chocolate! Teksturnya padat tapi ringan.",
        stats: { taste: 5.0, ambience: 4.9, value: 4.4 },
        artKey: "gelato",
        distanceLabel: "1.4 km",
        photos: [
          { id: "p-6a", url: getFoodArtDataUrl("gelato"), caption: "Pistachio & Dark Choco" },
        ],
      },
      createdAt: daysAgo(17),
      updatedAt: daysAgo(17),
      deletedAt: null,
    },
    {
      id: "10000000-0000-4000-8000-000000000007",
      userId: DEMO_USER_ID,
      title: "Bakmi GM Panglima Polim",
      category: "Bakso & Mie",
      status: "published",
      latitude: -6.2458,
      longitude: 106.7995,
      rating: 4.4,
      payload: {
        area: "Blok M",
        address: "Jl. Panglima Polim No. 9, Jakarta Selatan",
        city: "Jakarta Selatan",
        pricePerPortion: "Rp 38.000",
        note: "Pangsit gorengnya selalu kriuk legendaris! Comfort food paling aman pas hujan.",
        stats: { taste: 4.5, ambience: 4.1, value: 4.6 },
        artKey: "ramen",
        distanceLabel: "3.0 km",
        photos: [
          { id: "p-7a", url: getFoodArtDataUrl("ramen"), caption: "Bakmi Spesial + Pangsit" },
        ],
      },
      createdAt: daysAgo(20),
      updatedAt: daysAgo(20),
      deletedAt: null,
    },
    {
      id: "10000000-0000-4000-8000-000000000008",
      userId: DEMO_USER_ID,
      title: "Kopi Nako Bandung Braga",
      category: "Kopi",
      status: "published",
      latitude: -6.9175,
      longitude: 107.6095,
      rating: 4.6,
      payload: {
        area: "Braga",
        address: "Jl. Braga No. 32, Bandung",
        city: "Bandung",
        pricePerPortion: "Rp 28.000",
        note: "Suasana sore di Braga enak banget sambil ngopi dingin dan lihat gedung tua.",
        stats: { taste: 4.4, ambience: 4.9, value: 4.5 },
        artKey: "coffee",
        distanceLabel: "152 km",
        photos: [
          { id: "p-8a", url: getFoodArtDataUrl("coffee"), caption: "Es Kopi Nako" },
        ],
      },
      createdAt: daysAgo(28),
      updatedAt: daysAgo(28),
      deletedAt: null,
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: crypto.randomUUID(),
      recordId: seedRecords[0].id,
      actorId: DEMO_USER_ID,
      actionName: "Catat ulasan Ramen Ya! Kemang",
      createdAt: daysAgo(2),
    },
    {
      id: crypto.randomUUID(),
      recordId: seedRecords[1].id,
      actorId: DEMO_USER_ID,
      actionName: "Edit rating Kopi Tuku Cipete",
      createdAt: daysAgo(4),
    },
    {
      id: crypto.randomUUID(),
      recordId: seedRecords[2].id,
      actorId: DEMO_USER_ID,
      actionName: "Upload foto Croissant Senja",
      createdAt: daysAgo(8),
    },
  ];

  return { users: [demoUser], records: seedRecords, activityLogs };
}

function readDb(): DatabaseState {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const seed = buildSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
  const raw = fs.readFileSync(DB_FILE, "utf8");
  return JSON.parse(raw) as DatabaseState;
}

function writeDb(state: DatabaseState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf8");
}

export function findUserByIdentifier(identifier: string): StoredUser | undefined {
  const db = readDb();
  const q = identifier.trim().toLowerCase();
  return db.users.find(
    (u) => u.email.toLowerCase() === q || u.username.toLowerCase() === q
  );
}

export function getDemoUser(): SafeUser {
  const db = readDb();
  const u = db.users[0];
  const { passwordHash: _pw, ...safe } = u;
  void _pw;
  return safe;
}

export function listJournals(opts?: {
  userId?: string;
  search?: string;
  category?: string;
}): JournalRecord[] {
  const db = readDb();
  let items = db.records.filter((r) => !r.deletedAt);
  if (opts?.userId) items = items.filter((r) => r.userId === opts.userId);
  if (opts?.category && opts.category !== "Semua") {
    items = items.filter((r) => r.category === opts.category);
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
  return items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getJournalById(id: string): JournalRecord | null {
  const db = readDb();
  return db.records.find((r) => r.id === id && !r.deletedAt) ?? null;
}

export function createJournal(input: {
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
  artKey?: "ramen" | "coffee" | "bakery" | "satay" | "burger" | "gelato";
}): JournalRecord {
  const db = readDb();
  const nowIso = new Date().toISOString();
  const artKey = input.artKey || (input.category === "Kopi" ? "coffee" : input.category === "Dessert" ? "bakery" : input.category === "Street Food" ? "satay" : input.category === "Lokal" ? "burger" : "ramen");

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
    payload: {
      area: input.area || input.city,
      address: input.address || input.area,
      city: input.city || "Jakarta Selatan",
      pricePerPortion: input.pricePerPortion || "Rp 0",
      note: input.note,
      stats: input.stats,
      photos,
      artKey,
      distanceLabel: "Baru saja",
    },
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

export function updateJournal(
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
): JournalRecord | null {
  const db = readDb();
  const idx = db.records.findIndex((r) => r.id === id && !r.deletedAt);
  if (idx === -1) return null;

  const existing = db.records[idx];
  const nowIso = new Date().toISOString();

  const updated: JournalRecord = {
    ...existing,
    title: patch.title ?? existing.title,
    category: patch.category ?? existing.category,
    status: patch.status ?? existing.status,
    latitude: patch.latitude ?? existing.latitude,
    longitude: patch.longitude ?? existing.longitude,
    rating: patch.rating !== undefined ? Number(patch.rating.toFixed(1)) : existing.rating,
    payload: {
      ...existing.payload,
      area: patch.area ?? existing.payload.area,
      address: patch.address ?? existing.payload.address,
      city: patch.city ?? existing.payload.city,
      pricePerPortion: patch.pricePerPortion ?? existing.payload.pricePerPortion,
      note: patch.note ?? existing.payload.note,
      stats: patch.stats ?? existing.payload.stats,
      photos: patch.photos ?? existing.payload.photos,
    },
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

export function deleteJournal(id: string, userId: string): boolean {
  const db = readDb();
  const idx = db.records.findIndex((r) => r.id === id && !r.deletedAt);
  if (idx === -1) return false;
  const nowIso = new Date().toISOString();
  const target = db.records[idx];
  db.records[idx] = { ...target, deletedAt: nowIso, updatedAt: nowIso };
  db.activityLogs.unshift({
    id: crypto.randomUUID(),
    recordId: target.id,
    actorId: userId,
    actionName: `Hapus ulasan ${target.title}`,
    createdAt: nowIso,
  });
  writeDb(db);
  return true;
}

export function listActivityLogs(limit = 15): ActivityLog[] {
  const db = readDb();
  return db.activityLogs.slice(0, limit);
}

export function getDashboardStats() {
  const items = listJournals();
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
