import { z } from "zod";
import { FOOD_CATEGORIES } from "./types";

/**
 * Strip dangerous HTML tags / script protocols from plain-text inputs.
 * Since React auto-escapes JSX output, stripping tags + control chars keeps
 * data clean in storage, API responses, and map tooltips without jsdom overhead.
 */
export function sanitizeText(input: string): string {
  return input
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/javascript:/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .trim();
}

export function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (/[\s<>"'`\x00-\x1F\x7F]/.test(url)) return false;
  if (url.startsWith("data:")) {
    return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(url);
  }
  if (url.startsWith("/")) {
    return !url.startsWith("//");
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const loginSchema = z.object({
  identifier: z
    .string()
    .min(2, "Username atau email wajib diisi")
    .max(120)
    .transform(sanitizeText),
  password: z.string().min(4, "Password minimal 4 karakter").max(128),
});

export const registerSchema = z.object({
  username: z
    .string()
    .min(3, "Username minimal 3 karakter")
    .max(32)
    .regex(/^[a-zA-Z0-9_.-]+$/, "Username hanya boleh huruf, angka, titik, atau underscore")
    .transform(sanitizeText),
  email: z.string().email("Format email tidak valid").max(160).transform((v) => v.trim().toLowerCase()),
  displayName: z
    .string()
    .min(2, "Nama tampilan minimal 2 karakter")
    .max(80)
    .transform(sanitizeText),
  password: z.string().min(6, "Password minimal 6 karakter").max(128),
});

export const journalPhotoSchema = z.object({
  id: z.string().min(1).max(80),
  url: z
    .string()
    .max(1_500_000, "Ukuran foto terlalu besar")
    .refine(isSafeImageUrl, "URL foto tidak valid"),
  caption: z.string().max(160).optional().transform((v) => (v ? sanitizeText(v) : undefined)),
});

export const menuItemSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1, "Nama menu wajib diisi").max(120).transform(sanitizeText),
  price: z.string().max(60).transform(sanitizeText).default(""),
});

export const createJournalSchema = z.object({
  title: z
    .string()
    .min(2, "Nama tempat minimal 2 karakter")
    .max(120)
    .transform(sanitizeText),
  category: z.enum(FOOD_CATEGORIES as [string, ...string[]]),
  status: z.enum(["draft", "published", "archived"]).default("published"),
  rating: z.number().min(1).max(5),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  area: z.string().max(80).transform(sanitizeText).default(""),
  address: z.string().max(240).transform(sanitizeText).default(""),
  city: z.string().max(80).transform(sanitizeText).default(""),
  pricePerPortion: z.string().max(60).transform(sanitizeText).default(""),
  note: z.string().min(2, "Catatan rasa wajib diisi").max(1200).transform(sanitizeText),
  stats: z
    .object({
      taste: z.number().min(1).max(5),
      ambience: z.number().min(1).max(5),
      value: z.number().min(1).max(5),
    })
    .default({ taste: 4.5, ambience: 4.2, value: 4.4 }),
  photos: z.array(journalPhotoSchema).max(5).default([]),
  menuItems: z.array(menuItemSchema).max(30).default([]),
  artKey: z.enum(["ramen", "coffee", "bakery", "satay", "burger", "gelato"]).optional(),
});

export const updateJournalSchema = createJournalSchema.partial();

export const createWishlistSchema = z.object({
  title: z
    .string()
    .min(2, "Nama tempat minimal 2 karakter")
    .max(120)
    .transform(sanitizeText),
  category: z.enum(FOOD_CATEGORIES as [string, ...string[]]).default("Makanan"),
  area: z.string().max(80).transform(sanitizeText).default(""),
  note: z.string().max(400).transform(sanitizeText).default(""),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().min(100).max(5000).default(500),
});

export const updateWishlistSchema = z.object({
  visited: z.boolean().optional(),
  radiusMeters: z.number().min(100).max(5000).optional(),
  note: z.string().max(400).transform(sanitizeText).optional(),
});

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .min(2, "Nama tampilan minimal 2 karakter")
    .max(80)
    .transform(sanitizeText)
    .optional(),
  avatarUrl: z
    .union([
      z
        .string()
        .max(450_000, "Ukuran foto profil terlalu besar (maks ~300KB)")
        .refine(isSafeImageUrl, "Format foto profil tidak valid"),
      z.null(),
    ])
    .optional(),
});

export const followSchema = z.object({
  targetUserId: z.string().min(1, "ID pengguna wajib diisi").max(80),
});
