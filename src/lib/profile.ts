import { z } from "zod";

export const DIETS = ["veg", "eggetarian", "jain", "nonveg"] as const;
export type DietInput = (typeof DIETS)[number];

export const dietToDb = {
  veg: "VEG",
  eggetarian: "EGGETARIAN",
  jain: "JAIN",
  nonveg: "NONVEG",
} as const;

export const dietFromDb = {
  VEG: "veg",
  EGGETARIAN: "eggetarian",
  JAIN: "jain",
  NONVEG: "nonveg",
} as const;

// Allergens are stored lower-case and trimmed so comparisons with dish data are exact.
export const normalizeAllergens = (list: string[]) =>
  Array.from(new Set(list.map((a) => a.trim().toLowerCase()).filter(Boolean)));

export const profileSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(60).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  diet: z.enum(DIETS).optional(),
  allergens: z.array(z.string().max(40)).max(20).optional(),
  defaultBudget: z.number().int().min(50).max(100000).optional(),
});

export const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
  name: z.string().trim().min(1).max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

// Body of POST /api/eval/token (contract from the brief).
export const evalProfileSchema = z.object({
  diet: z.enum(DIETS),
  allergens: z.array(z.string().max(40)).max(20).default([]),
  city: z.string().trim().min(1).max(60),
  budget: z.number().int().positive().max(100000).default(500),
});

type User = {
  id: string; email: string; name: string; address: string; city: string;
  lat: number | null; lng: number | null; diet: keyof typeof dietFromDb;
  allergens: string[]; defaultBudget: number;
};

export function publicProfile(u: User) {
  return {
    id: u.id, email: u.email, name: u.name, address: u.address, city: u.city,
    lat: u.lat, lng: u.lng, diet: dietFromDb[u.diet], allergens: u.allergens,
    defaultBudget: u.defaultBudget,
  };
}
