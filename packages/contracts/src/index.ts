import { z } from "zod";
import type { components } from "./generated/openapi.d.ts";

// Re-export TypeSpec-generated canonical domain types
export type TripSource = components["schemas"]["TripSource"];
export type AllowlistEntry = components["schemas"]["AllowlistEntry"];
export type TravelGroup = components["schemas"]["TravelGroup"];
export type Activity = components["schemas"]["Activity"];
export type Trip = components["schemas"]["Trip"];
export type TripDraft = components["schemas"]["TripDraft"];
export type TripImportBatch = components["schemas"]["TripImportBatch"];

export const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalUrlSchema = z
  .string()
  .trim()
  .url("Please enter a valid URL (https://...)")
  .optional()
  .or(z.literal("").transform(() => undefined));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address");

export const activitySchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "Activity title is required").max(160),
  date: z
    .string()
    .regex(isoDateRegex, "Date must be YYYY-MM-DD")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  location: z
    .string()
    .trim()
    .max(160)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  notes: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  albumUrl: optionalUrlSchema,
}) satisfies z.ZodType<Activity, z.ZodTypeDef, unknown>;

export const tripSourceSchema = z.enum([
  "manual",
  "google-photos-takeout",
]) satisfies z.ZodType<TripSource>;

export const tripDraftSchema = z
  .object({
    title: z.string().trim().min(1, "Trip title is required").max(160),
    startDate: z.string().regex(isoDateRegex, "Start date must be YYYY-MM-DD"),
    endDate: z.string().regex(isoDateRegex, "End date must be YYYY-MM-DD"),
    locationName: z.string().trim().min(1, "Location is required").max(200),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    summary: z
      .string()
      .trim()
      .max(4000)
      .optional()
      .or(z.literal("").transform(() => undefined)),
    albumUrl: optionalUrlSchema,
    tags: z.array(z.string().trim().min(1).max(40)).default([]),
    activities: z.array(activitySchema).default([]),
    source: tripSourceSchema.default("manual"),
    importHash: z.string().trim().min(1).optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  }) satisfies z.ZodType<TripDraft, z.ZodTypeDef, unknown>;

export const tripImportBatchSchema = z.object({
  version: z.literal("1"),
  generatedAt: z.string().min(1),
  source: tripSourceSchema,
  trips: z.array(tripDraftSchema),
}) satisfies z.ZodType<TripImportBatch, z.ZodTypeDef, unknown>;

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(80),
  description: z
    .string()
    .trim()
    .max(300)
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
