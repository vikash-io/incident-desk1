const { z } = require("zod");
const { ROLE_LIST, SEVERITIES, STATUSES, CATEGORIES } = require("../config/constants");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const text = (min, max, label) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

// ---- Auth ----
const registerSchema = z.object({
  name: text(2, 60, "Name"),
  email: z.string({ error: "Email is required" }).trim().toLowerCase().email("Enter a valid email"),
  password: z
    .string({ error: "Password is required" })
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

const loginSchema = z.object({
  email: z.string({ error: "Email is required" }).trim().toLowerCase().email("Enter a valid email"),
  password: z.string({ error: "Password is required" }).min(1, "Password is required"),
});

const updateProfileSchema = z.object({ name: text(2, 60, "Name") });

// ---- Users (admin) ----
const updateUserSchema = z
  .object({
    role: z.enum(ROLE_LIST).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => v.role !== undefined || v.isActive !== undefined, "Nothing to update");

// ---- Incidents ----
const createIncidentSchema = z.object({
  title: text(3, 120, "Title"),
  description: text(10, 5000, "Description"),
  category: z.enum(CATEGORIES, { error: "Choose a valid category" }),
  severity: z.enum(SEVERITIES, { error: "Choose a valid severity" }),
});

const updateIncidentSchema = createIncidentSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

const transitionSchema = z.object({
  status: z.enum(STATUSES, { error: "Choose a valid status" }),
  note: z.string().trim().max(5000).optional(),
});

const assignSchema = z.object({ assigneeId: objectId.nullable() });

const noteSchema = z.object({ message: text(1, 2000, "Note") });

const listIncidentsSchema = z.object({
  status: z.enum(STATUSES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  category: z.enum(CATEGORIES).optional(),
  assignee: z.union([z.literal("me"), z.literal("unassigned"), objectId]).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["newest", "oldest", "priority", "updated"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const statsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
  tz: z
    .string()
    .max(64)
    .default("UTC")
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "Invalid time zone"),
});

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  updateUserSchema,
  createIncidentSchema,
  updateIncidentSchema,
  transitionSchema,
  assignSchema,
  noteSchema,
  listIncidentsSchema,
  statsQuerySchema,
};
