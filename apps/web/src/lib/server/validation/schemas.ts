<<<<<<< HEAD
// Re-export from the client-accessible location for backward compatibility.
// All schemas live in $lib/validation/schemas.ts (outside the server boundary).
export * from '$lib/validation/schemas';
=======
import { z } from 'zod';

// ---------------------------------------------------------------------------
// Service Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for creating a new service.
 * Validates all required fields and optional overrides.
 */
export const createServiceSchema = z.object({
	name: z.string().min(1),
	description: z.string().optional(),
	durationMinutes: z.int().min(1),
	price: z.int().min(0),
	currency: z.string().optional(),
	sortOrder: z.int().optional()
});

/**
 * Schema for updating an existing service.
 * All fields are optional — only provided fields are updated.
 */
export const updateServiceSchema = createServiceSchema.partial();

// ---------------------------------------------------------------------------
// Staff Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for creating a new staff member.
 */
export const createStaffSchema = z.object({
	name: z.string().min(1),
	email: z.email().optional(),
	phone: z.string().optional(),
	sortOrder: z.int().optional()
});

/**
 * Schema for updating an existing staff member.
 * All fields are optional — only provided fields are updated.
 */
export const updateStaffSchema = createStaffSchema.partial();

// ---------------------------------------------------------------------------
// Capability Schemas
// ---------------------------------------------------------------------------

/**
 * Schema for assigning a capability (service) to a staff member.
 */
export const assignCapabilitySchema = z.object({
	serviceId: z.uuid()
});

// ---------------------------------------------------------------------------
// Param Schemas
// ---------------------------------------------------------------------------

/**
 * Validates a single UUID string (for path parameters).
 */
export const uuidParamSchema = z.uuid();
>>>>>>> gsd/M001/S02
