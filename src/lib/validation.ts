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
  if (url.startsWith("data:image/")) return true;
  if (url.startsWith("/")) return true;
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

export const journalPhotoSchema = z.object({
  id: z.string().min(1).max(80),
  url: z
    .string()
    .max(2_500_000, "Ukuran foto terlalu besar")
    .refine(isSafeImageUrl, "URL foto tidak valid"),
  caption: z.string().max(160).optional().transform((v) => (v ? sanitizeText(v) : undefined)),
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
  area: z.string().min(1).max(80).transform(sanitizeText).default("Jakarta"),
  address: z.string().max(240).transform(sanitizeText).default(""),
  city: z.string().max(80).transform(sanitizeText).default("Jakarta Selatan"),
  pricePerPortion: z.string().max(60).transform(sanitizeText).default("Rp 0"),
  note: z.string().min(2, "Catatan rasa wajib diisi").max(1200).transform(sanitizeText),
  stats: z
    .object({
      taste: z.number().min(1).max(5),
      ambience: z.number().min(1).max(5),
      value: z.number().min(1).max(5),
    })
    .default({ taste: 4.5, ambience: 4.2, value: 4.4 }),
  photos: z.array(journalPhotoSchema).max(5).default([]),
  artKey: z.enum(["ramen", "coffee", "bakery", "satay", "burger", "gelato"]).optional(),
});

export const updateJournalSchema = createJournalSchema.partial();
