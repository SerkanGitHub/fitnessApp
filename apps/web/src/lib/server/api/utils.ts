import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import type { z } from 'zod';
<<<<<<< HEAD
<<<<<<< HEAD
import { uuidParamSchema } from '$lib/validation/schemas';
=======
import { uuidParamSchema } from '$lib/server/validation/schemas';
>>>>>>> gsd/M001/S02
=======
import { uuidParamSchema } from '$lib/validation/schemas';
>>>>>>> gsd/M001/S05

// ---------------------------------------------------------------------------
// Tenant Extraction
// ---------------------------------------------------------------------------

/**
 * Extract tenantId from event.locals.
 * Returns a tuple: [tenantId, null] on success, [null, Response] on failure.
 * Pattern allows early return in route handlers:
 *   const [tenantId, err] = requireTenantId(event);
 *   if (err) return err;
 */
export function requireTenantId(
	event: RequestEvent
): [string, null] | [null, Response] {
	const tenantId = event.locals.tenantId;
	if (!tenantId) {
		return [
			null,
			json({ error: 'Missing tenant ID' }, { status: 401 })
		];
	}
	return [tenantId, null];
}

// ---------------------------------------------------------------------------
// Body Validation
// ---------------------------------------------------------------------------

/**
 * Parse and validate a JSON request body against a zod schema.
 * Returns a tuple: [data, null] on success, [null, Response] on failure.
 *   const [data, err] = await validateBody(request, createServiceSchema);
 *   if (err) return err;
 */
export async function validateBody<T extends z.ZodType>(
	request: Request,
	schema: T
): Promise<[z.infer<T>, null] | [null, Response]> {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return [null, json({ error: 'Invalid JSON body' }, { status: 400 })];
	}

	const result = schema.safeParse(body);
	if (!result.success) {
		const firstIssue = result.error.issues[0];
		const path = firstIssue?.path?.join('.') || '';
		const message = path
			? `${path}: ${firstIssue?.message}`
			: firstIssue?.message ?? 'Validation failed';
		return [null, json({ error: message }, { status: 400 })];
	}

	return [result.data, null];
}

// ---------------------------------------------------------------------------
// UUID Validation
// ---------------------------------------------------------------------------

/**
 * Validate a string is a valid UUID.
 * Returns a tuple: [uuid, null] on success, [null, Response] on failure.
 */
export function validateUuid(id: string): [string, null] | [null, Response] {
	const result = uuidParamSchema.safeParse(id);
	if (!result.success) {
		return [null, json({ error: 'Invalid UUID' }, { status: 400 })];
	}
	return [result.data, null];
}

// ---------------------------------------------------------------------------
// Error Responses
// ---------------------------------------------------------------------------

/**
 * Return a 404 JSON response.
 */
export function notFound(): Response {
	return json({ error: 'Not found' }, { status: 404 });
}

/**
 * Return a 409 Conflict JSON response.
 */
export function conflict(message: string): Response {
	return json({ error: message }, { status: 409 });
}
